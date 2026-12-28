import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import axios from "axios";
import { Not, Repository } from "typeorm";

import { EMAIL_AGE_CONFIG } from "../auto-responder/auto-responder-constants";
import {
  AUTOMATED_SUBJECT_PATTERNS,
  matchesAnyPattern,
} from "../auto-responder/automated-email-patterns";
import { safeAxiosConfig } from "../common/safe-http/safe-http";
import { assertSafeOutboundUrl } from "../common/url-validation.utils";
import {
  WORKFLOW_REPLY_SKIP_REASON,
  WORKFLOW_RESULT_STATUS,
  WorkflowReplySkipReason,
  WorkflowResultStatus,
} from "../constants/domain-statuses";
import { WORKFLOW_STEP_TYPES } from "../constants/domain-types";
import { JEV_DECISION_KINDS } from "../constants/jev.constants";
import { SAFE_HTTP } from "../constants/safe-http.constants";
import { MILLISECONDS } from "../constants/time-constants";
import { WorkflowExecutionLog } from "../database/entities/workflow-execution-log.entity";
import { WorkflowRule } from "../database/entities/workflow-rule.entity";
import { EmailArchiveService } from "../emails/email-archive.service";
import { EmailProviderManager } from "../emails/email-provider-manager.service";
import { EmailsService } from "../emails/emails.service";
import { EncryptionHelper } from "../encryption/encryption.helper";
import { LLMCoreService } from "../llm/llm-core.service";
import { LLM_OP_EVALUATE_WORKFLOW_CONDITION } from "../llm/llm-operations";
import { MCPClientManagerService } from "../mcp/mcp-client-manager.service";
import { isEmailFromUser } from "../summarization/summarization.helpers";
import { UsersService } from "../users/users.service";
import { extractEmailAddress } from "../utils/email-address.utils";
import { buildReplySubject } from "../utils/reply-subject.util";
import {
  WorkflowAction,
  WorkflowActionMCPTool,
  WorkflowActionReply,
  WorkflowActionResult,
  WorkflowActionWebhook,
  WorkflowContext,
  WorkflowExecutionResult,
  WorkflowExecutionStatus,
} from "./types/workflow.types";
import {
  UNRESOLVED_AI_PREFIX,
  WorkflowVariableResolver,
} from "./workflow-variable-resolver";

const REPLY_LOCK_PREFIX = "workflow-reply:";
const WEBHOOK_TIMEOUT_MS = 15_000;
const MAX_NL_BODY_CHARS = 2000;

/** First {@link SAFE_HTTP.WEBHOOK_RESPONSE_SNIPPET_CHARS} characters of a webhook response body. */
export function truncateResponseSnippet(body: unknown): string {
  const text =
    typeof body === "string" ? body : (JSON.stringify(body ?? "") ?? "");
  return text.slice(0, SAFE_HTTP.WEBHOOK_RESPONSE_SNIPPET_CHARS);
}
const NL_VERDICT_MAX_TOKENS = 64;
/** The JSON key the condition-evaluation prompt asks the LLM to answer with. */
const NL_VERDICT_KEY = "matches";

/**
 * Reads the boolean verdict from the LLM's JSON reply. Returns null for
 * anything that is not a JSON object with a real boolean verdict — a quoted
 * "true"/"false" or a missing key is not a decision the caller can trust.
 */
function parseNaturalLanguageVerdict(response: string): boolean | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(response);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const verdict: unknown = (parsed as Record<string, unknown>)[NL_VERDICT_KEY];
  return typeof verdict === "boolean" ? verdict : null;
}

interface ActionOutcome {
  output: unknown;
  resolved?: Record<string, string>;
  /** The step decided to do nothing, which is not a failure. */
  isSkipped?: boolean;
}

/** The run a step belongs to. */
interface WorkflowRun {
  logId: string;
  /** Results of the steps before this one. */
  results: WorkflowActionResult[];
}

function summarizeStatus(
  results: WorkflowActionResult[],
): WorkflowExecutionStatus {
  const hasResult = (status: WorkflowResultStatus) =>
    results.some((result) => result.status === status);

  if (!hasResult(WORKFLOW_RESULT_STATUS.FAILED)) return "success";
  return hasResult(WORKFLOW_RESULT_STATUS.SUCCESS)
    ? "partial_failure"
    : "failed";
}

/**
 * Executes a matched workflow rule: resolves variables, invokes actions,
 * records the execution log.
 *
 * Part of feature #1483 — Automated Email Workflows.
 */
@Injectable()
export class WorkflowExecutionService {
  private readonly logger = new Logger(WorkflowExecutionService.name);

  constructor(
    @InjectRepository(WorkflowExecutionLog)
    private readonly logsRepo: Repository<WorkflowExecutionLog>,
    private readonly variableResolver: WorkflowVariableResolver,
    private readonly mcpClientManager: MCPClientManagerService,
    private readonly emailProviderManager: EmailProviderManager,
    private readonly emailArchiveService: EmailArchiveService,
    private readonly llmCoreService: LLMCoreService,
    private readonly usersService: UsersService,
    private readonly emailsService: EmailsService,
  ) {}

  /**
   * Execute a workflow rule against an email context.
   * Returns a structured result with per-action outcomes.
   */
  async execute(
    rule: WorkflowRule,
    context: WorkflowContext,
  ): Promise<WorkflowExecutionResult> {
    this.logger.log(
      `Executing workflow "${rule.name}" (${rule.id}) for thread ${context.emailThreadId}`,
    );

    const log = this.logsRepo.create({
      workflowRuleId: rule.id,
      userId: context.userId,
      emailThreadId: context.emailThreadId,
      status: "running" as WorkflowExecutionStatus,
      actionResults: [],
      resolvedVariables: null,
    });
    await this.logsRepo.save(log);

    const actionResults: WorkflowActionResult[] = [];
    let resolvedVariables: Record<string, string> = {};

    for (const [i, action] of rule.actions.entries()) {
      const start = Date.now();
      const step = { actionIndex: i, actionType: action.type };
      try {
        const { output, resolved, isSkipped } = await this.executeAction(
          action,
          rule,
          context,
          { logId: log.id, results: actionResults },
        );
        if (resolved) resolvedVariables = { ...resolvedVariables, ...resolved };
        actionResults.push({
          ...step,
          status: isSkipped
            ? WORKFLOW_RESULT_STATUS.SKIPPED
            : WORKFLOW_RESULT_STATUS.SUCCESS,
          output,
          durationMs: Date.now() - start,
        });
      } catch (err) {
        this.logger.error(
          `Action ${i} (${action.type}) failed for workflow ${rule.id}: ${(err as Error).message}`,
        );
        actionResults.push({
          ...step,
          status: WORKFLOW_RESULT_STATUS.FAILED,
          error: (err as Error).message,
          durationMs: Date.now() - start,
        });
        // Continue with remaining actions (partial_failure is acceptable)
      }
      // Overwrites a reply's claim, so a failed send leaves the thread free.
      await this.logsRepo.update(log.id, { actionResults });
    }

    const status = summarizeStatus(actionResults);

    // Persist completed log
    await this.logsRepo.update(log.id, {
      status,
      actionResults,
      resolvedVariables,
    });

    return {
      matched: true,
      ruleId: rule.id,
      ruleName: rule.name,
      status,
      actionResults,
      resolvedVariables,
    };
  }

  /**
   * Evaluate a rule's naturalLanguageCondition via LLM.
   * Returns true if the condition matches (or if there is no NL condition).
   *
   * Fails closed: a failed LLM call or an unparseable verdict counts as "not
   * matched". Workflow actions mutate the user's mailbox (archive removes
   * INBOX and marks read in Gmail), so an outage must never run them on mail
   * the condition was meant to exclude.
   */
  async evaluateNaturalLanguageCondition(
    rule: WorkflowRule,
    context: WorkflowContext,
  ): Promise<boolean> {
    const nlCondition = rule.condition.naturalLanguageCondition;
    if (!nlCondition) return true;

    const prompt = [
      "You are an email classifier. Determine whether the following email matches the condition.",
      "",
      `CONDITION: ${nlCondition}`,
      "",
      `FROM: ${context.from}`,
      `SUBJECT: ${context.subject}`,
      `SUMMARY: ${context.summary}`,
      `BODY (truncated): ${context.body.slice(0, MAX_NL_BODY_CHARS)}`,
      "",
      `Reply with a JSON object: {"${NL_VERDICT_KEY}": true} or {"${NL_VERDICT_KEY}": false}`,
    ].join("\n");

    let response: string;
    try {
      response = await this.llmCoreService.generateText({
        prompt,
        operation: LLM_OP_EVALUATE_WORKFLOW_CONDITION,
        jevDecision: { kind: JEV_DECISION_KINDS.WORKFLOW_CONDITION, input: {} },
        maxTokens: NL_VERDICT_MAX_TOKENS,
        jsonMode: true,
        userId: context.userId,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `NL condition evaluation failed for workflow ${rule.id}: ${reason}. Treating as not matched; no actions will run.`,
      );
      return false;
    }

    const verdict = parseNaturalLanguageVerdict(response);
    if (verdict === null) {
      // The response text is not logged: the model may echo email content.
      this.logger.warn(
        `NL condition evaluation for workflow ${rule.id} returned no usable verdict. Treating as not matched; no actions will run.`,
      );
      return false;
    }
    return verdict;
  }

  /**
   * True for a reply that a workflow sent. Gmail's sync stores it as a new mail
   * in the thread, and running a rule on it would repeat the rule's other steps.
   */
  async isWorkflowReply(
    context: WorkflowContext,
    messageId: string,
  ): Promise<boolean> {
    const runs = await this.logsRepo.find({
      where: { userId: context.userId, emailThreadId: context.emailThreadId },
      select: { id: true, actionResults: true },
    });
    return runs
      .flatMap((run) => run.actionResults ?? [])
      .some(
        ({ output }) =>
          (output as { messageId?: string } | null | undefined)?.messageId ===
          messageId,
      );
  }

  // ── Private action executors ──────────────────────────────────────────────────

  private async executeAction(
    action: WorkflowAction,
    rule: WorkflowRule,
    context: WorkflowContext,
    run: WorkflowRun,
  ): Promise<ActionOutcome> {
    switch (action.type) {
      case WORKFLOW_STEP_TYPES.REPLY:
        return this.executeReply(action, rule, context, run);
      case WORKFLOW_STEP_TYPES.MCP_TOOL:
        return this.executeMCPTool(action, context);
      case WORKFLOW_STEP_TYPES.WEBHOOK:
        return this.executeWebhook(action, context);
      case WORKFLOW_STEP_TYPES.ARCHIVE:
        return this.executeArchive(context);
      default:
        throw new Error(
          `Unknown action type: ${(action as WorkflowAction).type}`,
        );
    }
  }

  /**
   * Archive the matched email's thread. Reuses the app's archive path so the
   * thread is unstarred, marked read, flagged archived, and synced to the
   * provider — identical to a user archiving it by hand.
   */
  private async executeArchive(
    context: WorkflowContext,
  ): Promise<{ output: unknown }> {
    await this.emailArchiveService.archiveThreadById(
      context.userId,
      context.emailThreadId,
      { viaWorkflow: true },
    );
    return { output: { archived: true, threadId: context.emailThreadId } };
  }

  private async executeReply(
    action: WorkflowActionReply,
    rule: WorkflowRule,
    context: WorkflowContext,
    run: WorkflowRun,
  ): Promise<ActionOutcome> {
    const skipReason = await this.findReplySkipReason(rule, context, run);
    if (skipReason) return this.skipReply(rule, context, skipReason);

    const resolved = await this.variableResolver.resolve(
      { body: action.templateBody },
      context,
    );
    const { body } = resolved;
    if (body.includes(UNRESOLVED_AI_PREFIX))
      throw new Error("The AI could not fill in the reply template");

    // Use the user's primary connected provider (Gmail, Office 365, Zoho, etc.)
    const provider = await this.emailProviderManager.getPrimaryProvider(
      context.userId,
    );
    if (!provider)
      throw new Error("No email provider available for reply action");

    if (!(await this.claimReply(rule, context, run)))
      return this.skipReply(
        rule,
        context,
        WORKFLOW_REPLY_SKIP_REASON.ALREADY_REPLIED,
      );
    const result = await provider.sendReply(context.userId, {
      threadId: context.providerThreadId,
      to: context.from,
      subject: buildReplySubject(context.subject, false),
      body,
    });

    return { output: result, resolved };
  }

  private skipReply(
    rule: WorkflowRule,
    context: WorkflowContext,
    skipReason: WorkflowReplySkipReason,
  ): ActionOutcome {
    this.logger.log(
      `Workflow ${rule.id} sent no reply in thread ${context.emailThreadId}: ${skipReason}`,
    );
    return { output: { skipReason }, isSkipped: true };
  }

  /**
   * Nobody reads a workflow's reply before it goes out, so it must never be
   * able to start a loop with another robot: one reply per rule and thread, and
   * none to an automatic message or to the user's own mail. Old mail gets none
   * either, or importing it would answer months-old conversations.
   */
  private async findReplySkipReason(
    rule: WorkflowRule,
    context: WorkflowContext,
    run: WorkflowRun,
  ): Promise<WorkflowReplySkipReason | null> {
    if (matchesAnyPattern(context.subject, AUTOMATED_SUBJECT_PATTERNS))
      return WORKFLOW_REPLY_SKIP_REASON.AUTOMATIC_MESSAGE;
    const ageHours = (Date.now() - context.date.getTime()) / MILLISECONDS.HOUR;
    if (ageHours > EMAIL_AGE_CONFIG.MAX_EMAIL_AGE_HOURS)
      return WORKFLOW_REPLY_SKIP_REASON.TOO_OLD;
    if (await this.isFromUser(context))
      return WORKFLOW_REPLY_SKIP_REASON.OWN_MESSAGE;
    if (await this.hasRepliedInThread(this.logsRepo, rule, context, run))
      return WORKFLOW_REPLY_SKIP_REASON.ALREADY_REPLIED;
    return null;
  }

  /** The user can sign in with one address and send mail from another. */
  private async isFromUser(context: WorkflowContext): Promise<boolean> {
    if (context.isSentByUser) return true;
    const [user, accounts] = await Promise.all([
      this.usersService.findOneForSummary(context.userId),
      this.emailsService.getConnectedAccounts(context.userId),
    ]);
    return [
      EncryptionHelper.tryDecrypt(user?.email),
      ...accounts.map((account) => account.email),
    ].some((address) =>
      isEmailFromUser(context.from, extractEmailAddress(address)),
    );
  }

  /**
   * Takes the thread for this rule's one reply, right before it is sent. The
   * lock lets one job at a time look and claim, so two jobs for the same thread
   * can't both send. A crash leaves the claim in place: the thread may then get
   * no automatic reply, which is better than two.
   */
  private claimReply(
    rule: WorkflowRule,
    context: WorkflowContext,
    run: WorkflowRun,
  ): Promise<boolean> {
    return this.logsRepo.manager.transaction(async (manager) => {
      await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `${REPLY_LOCK_PREFIX}${rule.id}:${context.emailThreadId}`,
      ]);
      const logs = manager.getRepository(WorkflowExecutionLog);
      if (await this.hasRepliedInThread(logs, rule, context, run)) return false;
      const claim: WorkflowActionResult = {
        actionIndex: run.results.length,
        actionType: WORKFLOW_STEP_TYPES.REPLY,
        status: WORKFLOW_RESULT_STATUS.SENDING,
        durationMs: 0,
      };
      await logs.update(run.logId, { actionResults: [...run.results, claim] });
      return true;
    });
  }

  /** Looks at other runs only, so a rule with two reply steps sends both. */
  private async hasRepliedInThread(
    logs: Repository<WorkflowExecutionLog>,
    rule: WorkflowRule,
    context: WorkflowContext,
    run: WorkflowRun,
  ): Promise<boolean> {
    const otherRuns = await logs.find({
      where: {
        id: Not(run.logId),
        workflowRuleId: rule.id,
        emailThreadId: context.emailThreadId,
      },
      select: { id: true, actionResults: true },
    });
    return otherRuns
      .flatMap((otherRun) => otherRun.actionResults ?? [])
      .some(
        (result) =>
          (result.status === WORKFLOW_RESULT_STATUS.SUCCESS ||
            result.status === WORKFLOW_RESULT_STATUS.SENDING) &&
          (result.actionType ?? rule.actions[result.actionIndex]?.type) ===
            WORKFLOW_STEP_TYPES.REPLY,
      );
  }

  private async executeMCPTool(
    action: WorkflowActionMCPTool,
    context: WorkflowContext,
  ): Promise<{ output: unknown; resolved: Record<string, string> }> {
    const resolved = await this.variableResolver.resolve(
      action.parameters,
      context,
    );

    // Convert resolved strings to typed MCP tool arguments
    const toolArgs: Record<string, unknown> = { ...resolved };

    const output = await this.mcpClientManager.callTool(
      action.serverId,
      action.toolName,
      toolArgs,
      // The server id comes from the stored action, so it is only honoured
      // for a connection the workflow's owner actually has.
      context.userId,
    );

    return { output, resolved };
  }

  private async executeWebhook(
    action: WorkflowActionWebhook,
    context: WorkflowContext,
  ): Promise<{ output: unknown; resolved: Record<string, string> }> {
    const resolved = await this.variableResolver.resolve(
      { body: action.bodyTemplate },
      context,
    );

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(action.headers ?? {}),
    };

    // Guard against SSRF: only allow https:// and reject private/loopback hosts.
    assertSafeOutboundUrl(action.url, "webhook URL");

    // Parse the resolved body template as JSON before sending.
    // Sending a raw string would set Content-Type: application/json but deliver a string,
    // breaking most webhook receivers that expect a parsed JSON object.
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(resolved.body);
    } catch {
      // If the template isn't valid JSON (e.g. plain-text body), send as-is
      parsedBody = resolved.body;
    }

    const response = await axios<string>({
      ...safeAxiosConfig({
        timeoutMs: WEBHOOK_TIMEOUT_MS,
        maxResponseBytes: SAFE_HTTP.WEBHOOK_MAX_RESPONSE_BYTES,
      }),
      method: action.method,
      url: action.url,
      headers,
      // eslint-disable-next-line id-denylist -- required by axios AxiosRequestConfig API
      data: parsedBody,
      responseType: "text",
      // Keep the raw text: only a short snippet is stored.
      transformResponse: (raw: string) => raw,
    });

    // Execution logs are readable by the user, so keep only the status and a
    // short snippet of whatever the receiver answered.
    return {
      output: {
        status: response.status,
        responseSnippet: truncateResponseSnippet(response.data),
      },
      resolved,
    };
  }
}
