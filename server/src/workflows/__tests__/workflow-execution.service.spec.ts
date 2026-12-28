import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { createServer, Server } from "http";
import { AddressInfo } from "net";

import { WorkflowExecutionLog } from "../../database/entities/workflow-execution-log.entity";
import { WorkflowRule } from "../../database/entities/workflow-rule.entity";
import { EmailArchiveService } from "../../emails/email-archive.service";
import { EmailProviderManager } from "../../emails/email-provider-manager.service";
import { EmailsService } from "../../emails/emails.service";
import { LLMCoreService } from "../../llm/llm-core.service";
import { MCPClientManagerService } from "../../mcp/mcp-client-manager.service";
import { UsersService } from "../../users/users.service";
import { WorkflowAction, WorkflowContext } from "../types/workflow.types";
import {
  truncateResponseSnippet,
  WorkflowExecutionService,
} from "../workflow-execution.service";
import { WorkflowVariableResolver } from "../workflow-variable-resolver";

const mockContext: WorkflowContext = {
  userId: "user-1",
  emailThreadId: "thread-1",
  providerThreadId: "provider-thread-1",
  from: "billing@upwork.com",
  fromName: "Upwork",
  subject: "Weekly Billing Summary",
  date: new Date("2026-03-25"),
  summary: "Upwork billing summary",
  body: "Total: $500",
  category: "Billing",
  priority: "medium",
};

const OWN_EMAIL = "me@example.com";
const HOUR_MS = 3_600_000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

const makeRule = (overrides: Partial<WorkflowRule> = {}): WorkflowRule => ({
  id: "rule-1",
  userId: "user-1",
  user: {} as never,
  name: "Test Rule",
  enabled: true,
  priority: 0,
  condition: { fromPatterns: [], subjectPatterns: [] },
  actions: [],
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeNlRule = (): WorkflowRule =>
  makeRule({
    condition: {
      fromPatterns: [],
      subjectPatterns: [],
      naturalLanguageCondition: "some condition",
    },
  });

type LogRow = Partial<WorkflowExecutionLog>;

/**
 * Keeps its rows like the real table, and runs one transaction at a time like
 * the advisory lock does.
 */
const createLogsRepo = () => {
  const rows: LogRow[] = [];
  const lockQuery = jest.fn().mockResolvedValue([]);
  let lockHeld: Promise<unknown> = Promise.resolve();
  const repo = {
    create: jest.fn((row: LogRow) => ({ ...row })),
    save: jest.fn(async (row: LogRow) => {
      row.id = `log-${rows.length + 1}`;
      rows.push({ ...row });
      return row;
    }),
    update: jest.fn(async (id: string, changes: LogRow) => {
      const row = rows.find((candidate) => candidate.id === id);
      Object.assign(row ?? {}, JSON.parse(JSON.stringify(changes)));
    }),
    find: jest.fn(
      async ({ where }: { where: LogRow & { id?: { value: string } } }) =>
        rows.filter(
          (row) =>
            row.id !== where.id?.value &&
            row.workflowRuleId === where.workflowRuleId &&
            row.emailThreadId === where.emailThreadId,
        ),
    ),
    manager: {
      transaction: jest.fn((work: (manager: unknown) => Promise<unknown>) => {
        const run = lockHeld.then(() =>
          work({ query: lockQuery, getRepository: () => repo }),
        );
        lockHeld = run.catch(() => undefined);
        return run;
      }),
    },
  };
  return { ...repo, rows, lockQuery };
};

describe("WorkflowExecutionService", () => {
  let service: WorkflowExecutionService;
  let mcpClient: jest.Mocked<MCPClientManagerService>;
  let archiveService: { archiveThreadById: jest.Mock };
  let logsRepo: ReturnType<typeof createLogsRepo>;
  let sendReply: jest.Mock;
  let getConnectedAccounts: jest.Mock;

  beforeEach(async () => {
    logsRepo = createLogsRepo();
    getConnectedAccounts = jest.fn().mockResolvedValue([]);
    sendReply = jest.fn().mockResolvedValue({ messageId: "sent-1" });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkflowExecutionService,
        {
          provide: getRepositoryToken(WorkflowExecutionLog),
          useValue: logsRepo,
        },
        {
          provide: WorkflowVariableResolver,
          useValue: {
            resolve: jest
              .fn()
              .mockImplementation((params) => Promise.resolve(params)),
          },
        },
        {
          provide: MCPClientManagerService,
          useValue: {
            callTool: jest.fn(),
          },
        },
        {
          provide: EmailProviderManager,
          useValue: {
            getProvider: jest.fn(),
            getPrimaryProvider: jest.fn().mockResolvedValue({ sendReply }),
          },
        },
        {
          provide: EmailArchiveService,
          useValue: {
            archiveThreadById: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: LLMCoreService,
          useValue: {
            generateText: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findOneForSummary: jest
              .fn()
              .mockResolvedValue({ email: OWN_EMAIL }),
          },
        },
        { provide: EmailsService, useValue: { getConnectedAccounts } },
      ],
    }).compile();

    service = module.get<WorkflowExecutionService>(WorkflowExecutionService);
    mcpClient = module.get(MCPClientManagerService);
    archiveService = module.get(EmailArchiveService);
  });

  it("archives the thread for an archive action", async () => {
    const rule = makeRule({ actions: [{ type: "archive" }] });

    const result = await service.execute(rule, mockContext);

    expect(archiveService.archiveThreadById).toHaveBeenCalledWith(
      mockContext.userId,
      mockContext.emailThreadId,
      { viaWorkflow: true },
    );
    expect(result.status).toBe("success");
  });

  it("returns success when all actions succeed", async () => {
    mcpClient.callTool.mockResolvedValue({ taskId: "task-123" });

    const rule = makeRule({
      actions: [
        {
          type: "mcp_tool",
          serverId: "fb-server",
          toolName: "create-task",
          parameters: { title: "Task: {{subject}}" },
        },
      ],
    });

    const result = await service.execute(rule, mockContext);

    expect(result.matched).toBe(true);
    expect(result.status).toBe("success");
    expect(result.actionResults?.[0].status).toBe("success");
  });

  it("returns partial_failure when some actions fail", async () => {
    mcpClient.callTool
      .mockResolvedValueOnce({ taskId: "task-1" })
      .mockRejectedValueOnce(new Error("MCP timeout"));

    const rule = makeRule({
      actions: [
        {
          type: "mcp_tool",
          serverId: "fb-server",
          toolName: "create-task",
          parameters: { title: "Task 1" },
        },
        {
          type: "mcp_tool",
          serverId: "fb-server",
          toolName: "create-task",
          parameters: { title: "Task 2" },
        },
      ],
    });

    const result = await service.execute(rule, mockContext);
    expect(result.status).toBe("partial_failure");
  });

  it("returns failed when all actions fail", async () => {
    mcpClient.callTool.mockRejectedValue(new Error("MCP unavailable"));

    const rule = makeRule({
      actions: [
        {
          type: "mcp_tool",
          serverId: "fb-server",
          toolName: "create-task",
          parameters: { title: "Task" },
        },
      ],
    });

    const result = await service.execute(rule, mockContext);
    expect(result.status).toBe("failed");
    expect(result.actionResults?.[0].error).toBe("MCP unavailable");
  });

  it("returns success with no actions", async () => {
    const rule = makeRule({ actions: [] });
    const result = await service.execute(rule, mockContext);
    expect(result.status).toBe("success");
  });

  describe("executeReply", () => {
    const archiveStep: WorkflowAction = { type: "archive" };
    const replyStep: WorkflowAction = { type: "reply", templateBody: "Thanks" };
    const replyRule = makeRule({ actions: [archiveStep, replyStep] });
    const REPLY_ACTION_INDEX = 1;

    const executeRule = (
      rule: WorkflowRule,
      context: Partial<WorkflowContext> = {},
    ) =>
      service.execute(rule, { ...mockContext, date: hoursAgo(1), ...context });

    const executeAndGetReplyResult = async (
      context: Partial<WorkflowContext> = {},
    ) => {
      const result = await executeRule(replyRule, context);
      return { result, reply: result.actionResults?.[REPLY_ACTION_INDEX] };
    };

    /** A run from before the step type was stored. */
    const givenEarlierRun = (replyStatus: "success" | "failed" | "skipped") =>
      logsRepo.rows.push({
        id: "log-0",
        workflowRuleId: replyRule.id,
        emailThreadId: mockContext.emailThreadId,
        actionResults: [
          { actionIndex: 0, status: "success", durationMs: 1 },
          {
            actionIndex: REPLY_ACTION_INDEX,
            status: replyStatus,
            durationMs: 1,
          },
        ],
      });

    it("replies in the provider's thread", async () => {
      const { reply } = await executeAndGetReplyResult();

      expect(reply?.status).toBe("success");
      expect(sendReply).toHaveBeenCalledWith("user-1", {
        threadId: "provider-thread-1",
        to: "billing@upwork.com",
        subject: "Re: Weekly Billing Summary",
        body: "Thanks",
      });
    });

    it("does not stack Re: prefixes", async () => {
      await executeAndGetReplyResult({ subject: "Re: Invoice" });

      expect(sendReply.mock.calls[0][1].subject).toBe("Re: Invoice");
    });

    it("sends one reply per thread and still runs the other steps", async () => {
      givenEarlierRun("success");

      const { result, reply } = await executeAndGetReplyResult();

      expect(sendReply).not.toHaveBeenCalled();
      expect(reply).toMatchObject({
        status: "skipped",
        output: { skipReason: "already_replied_in_thread" },
      });
      expect(archiveService.archiveThreadById).toHaveBeenCalledTimes(1);
      expect(result.status).toBe("success");
    });

    it.each(["failed", "skipped"] as const)(
      "still replies when the earlier reply was %s",
      async (earlierStatus) => {
        givenEarlierRun(earlierStatus);

        await executeAndGetReplyResult();

        expect(sendReply).toHaveBeenCalledTimes(1);
      },
    );

    it("sends one reply when two jobs for the thread overlap", async () => {
      const runs = await Promise.all([
        executeAndGetReplyResult(),
        executeAndGetReplyResult(),
      ]);

      expect(sendReply).toHaveBeenCalledTimes(1);
      expect(runs.map(({ reply }) => reply?.status).sort()).toEqual([
        "skipped",
        "success",
      ]);
    });

    it("looks for an earlier reply under the lock of the rule and thread", async () => {
      await executeAndGetReplyResult();

      expect(logsRepo.lockQuery).toHaveBeenCalledWith(
        expect.stringContaining("pg_advisory_xact_lock"),
        ["workflow-reply:rule-1:thread-1"],
      );
      expect(logsRepo.lockQuery.mock.invocationCallOrder[0]).toBeLessThan(
        logsRepo.find.mock.invocationCallOrder.at(-1)!,
      );
    });

    it("does not reply again when the job is retried after the send", async () => {
      sendReply.mockImplementationOnce(async () => {
        logsRepo.update.mockRejectedValueOnce(new Error("connection lost"));
        return { messageId: "sent-1" };
      });
      await expect(executeAndGetReplyResult()).rejects.toThrow(
        "connection lost",
      );

      const { reply } = await executeAndGetReplyResult();

      expect(sendReply).toHaveBeenCalledTimes(1);
      expect(reply?.status).toBe("skipped");
    });

    it("lets another job reply as soon as a send has failed", async () => {
      sendReply.mockRejectedValueOnce(new Error("provider down"));
      // The other job gets its turn while the first run is in its last step.
      archiveService.archiveThreadById.mockImplementationOnce(() =>
        executeRule(makeRule({ actions: [replyStep] })),
      );

      const first = await executeRule(
        makeRule({ actions: [replyStep, archiveStep] }),
      );

      expect(first.actionResults?.[0]).toMatchObject({
        status: "failed",
        error: "provider down",
      });
      expect(sendReply).toHaveBeenCalledTimes(2);
    });

    it("recognises its reply after a step was added before it", async () => {
      await executeRule(makeRule({ actions: [replyStep] }));
      await executeRule(makeRule({ actions: [archiveStep, replyStep] }));

      expect(sendReply).toHaveBeenCalledTimes(1);
    });

    it("does not take another step's success for a reply", async () => {
      await executeRule(makeRule({ actions: [archiveStep] }));
      await executeRule(makeRule({ actions: [replyStep] }));

      expect(sendReply).toHaveBeenCalledTimes(1);
    });

    it("sends both replies of a rule with two reply steps", async () => {
      await executeRule(makeRule({ actions: [replyStep, replyStep] }));

      expect(sendReply).toHaveBeenCalledTimes(2);
    });

    it.each([
      ["Automatic reply: Invoice", "billing@upwork.com", "automatic_message"],
      ["Undeliverable: Invoice", "postmaster@upwork.com", "automatic_message"],
      ["Invoice", "Me <Me@Example.com>", "own_message"],
      ["Invoice", "Me <Me@Other-Mailbox.com>", "own_message"],
    ])("sends nothing for %s from %s", async (subject, from, skipReason) => {
      getConnectedAccounts.mockResolvedValue([
        { email: "me@other-mailbox.com" },
      ]);

      const { reply } = await executeAndGetReplyResult({ subject, from });

      expect(sendReply).not.toHaveBeenCalled();
      expect(reply).toMatchObject({
        status: "skipped",
        output: { skipReason },
      });
    });

    it.each([
      ["sent from an alias of the user", { isSentByUser: true }, "own_message"],
      ["older than a day", { date: hoursAgo(25) }, "too_old"],
    ])("sends nothing for mail %s", async (_case, context, skipReason) => {
      const { reply } = await executeAndGetReplyResult(context);

      expect(sendReply).not.toHaveBeenCalled();
      expect(reply?.output).toEqual({ skipReason });
    });

    it("still replies to mail that arrived 23 hours ago", async () => {
      await executeAndGetReplyResult({ date: hoursAgo(23) });

      expect(sendReply).toHaveBeenCalledTimes(1);
    });
  });

  describe("executeWebhook — SSRF protection", () => {
    it("rejects http:// webhook URLs", async () => {
      const rule = makeRule({
        actions: [
          {
            type: "webhook",
            url: "http://example.com/hook",
            method: "POST",
            bodyTemplate: "{}",
          },
        ],
      });

      const result = await service.execute(rule, mockContext);
      expect(result.status).toBe("failed");
      expect(result.actionResults?.[0].error).toMatch(/only https:\/\//);
    });

    it("rejects internal IP webhook URLs (SSRF)", async () => {
      const rule = makeRule({
        actions: [
          {
            type: "webhook",
            url: "https://169.254.169.254/latest/meta-data/",
            method: "POST",
            bodyTemplate: "{}",
          },
        ],
      });

      const result = await service.execute(rule, mockContext);
      expect(result.status).toBe("failed");
      expect(result.actionResults?.[0].error).toMatch(
        /private\/internal hosts/,
      );
    });

    it("rejects localhost webhook URLs", async () => {
      const rule = makeRule({
        actions: [
          {
            type: "webhook",
            url: "https://localhost:5432/internal",
            method: "POST",
            bodyTemplate: "{}",
          },
        ],
      });

      const result = await service.execute(rule, mockContext);
      expect(result.status).toBe("failed");
      expect(result.actionResults?.[0].error).toMatch(
        /private\/internal hosts/,
      );
    });
  });

  describe("executeWebhook — stored response", () => {
    const ORIGINAL_ENV = { ...process.env };
    let server: Server;
    let port: number;

    beforeEach(async () => {
      // Local receivers are only reachable with the development opt-in.
      process.env.NODE_ENV = "test";
      process.env.ALLOW_PRIVATE_OUTBOUND_URLS = "true";
      server = createServer((_req, res) => res.end("y".repeat(5000)));
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", () => resolve()),
      );
      ({ port } = server.address() as AddressInfo);
    });

    afterEach(async () => {
      process.env = { ...ORIGINAL_ENV };
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    it("keeps only the status and a truncated snippet of the body", async () => {
      const rule = makeRule({
        actions: [
          {
            type: "webhook",
            url: `http://127.0.0.1:${port}/hook`,
            method: "POST",
            bodyTemplate: "{}",
          },
        ],
      });

      const result = await service.execute(rule, mockContext);
      expect(result.status).toBe("success");
      expect(result.actionResults?.[0].output).toEqual({
        status: 200,
        responseSnippet: "y".repeat(500),
      });
    });
  });

  describe("truncateResponseSnippet", () => {
    it("truncates long strings to 500 characters", () => {
      expect(truncateResponseSnippet("z".repeat(600))).toHaveLength(500);
    });

    it("serialises non-string bodies", () => {
      expect(truncateResponseSnippet({ ok: true })).toBe('{"ok":true}');
    });

    it("handles an empty body", () => {
      expect(truncateResponseSnippet(undefined)).toBe('""');
    });
  });

  describe("evaluateNaturalLanguageCondition", () => {
    it("returns true when no NL condition", async () => {
      const rule = makeRule();
      const result = await service.evaluateNaturalLanguageCondition(
        rule,
        mockContext,
      );
      expect(result).toBe(true);
    });

    it("returns LLM decision when NL condition present", async () => {
      jest
        .spyOn(service["llmCoreService"], "generateText")
        .mockResolvedValue('{"matches": true}');
      const rule = makeRule({
        condition: {
          fromPatterns: [],
          subjectPatterns: [],
          naturalLanguageCondition: "billing summary with line items",
        },
      });
      const result = await service.evaluateNaturalLanguageCondition(
        rule,
        mockContext,
      );
      expect(result).toBe(true);
    });

    it("fails closed when the LLM call fails", async () => {
      jest
        .spyOn(service["llmCoreService"], "generateText")
        .mockRejectedValue(new Error("timeout"));
      const result = await service.evaluateNaturalLanguageCondition(
        makeNlRule(),
        mockContext,
      );
      expect(result).toBe(false);
    });

    it.each([
      ["unparseable JSON", "not json"],
      ["a non-object JSON value", "true"],
      ["a missing verdict", "{}"],
      ["a quoted boolean verdict", '{"matches": "true"}'],
    ])("fails closed on %s", async (_label, response) => {
      jest
        .spyOn(service["llmCoreService"], "generateText")
        .mockResolvedValue(response);
      const result = await service.evaluateNaturalLanguageCondition(
        makeNlRule(),
        mockContext,
      );
      expect(result).toBe(false);
    });

    it("returns false when the LLM says the condition does not match", async () => {
      jest
        .spyOn(service["llmCoreService"], "generateText")
        .mockResolvedValue('{"matches": false}');
      const result = await service.evaluateNaturalLanguageCondition(
        makeNlRule(),
        mockContext,
      );
      expect(result).toBe(false);
    });
  });
});
