import type { Repository } from "typeorm";

import type { CloudWatchService } from "../aws/cloudwatch.service";
import type { CategoryRulesService } from "../category-rules/category-rules.service";
import type { ContactTypeClassifierService } from "../crm/contact-type-classifier.service";
import type { Contact } from "../database/entities/contact.entity";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import type { UserEncryptionService } from "../encryption/user-encryption.service";
import type { CategoryShortlistService } from "../llm/category-shortlist.service";
import type { IncrementalAnalysisService } from "../llm/incremental-analysis.service";
import type { LLMCoreService } from "../llm/llm-core.service";
import type { PriorityCacheService } from "../priority/priority-cache.service";
import type { ProtoCategoriesService } from "../proto-categories/proto-categories.service";
import type { JobPerformanceTracker } from "../queue/job-performance-tracker";
import type { SummarizationService } from "../summarization/summarization.service";
import type { EmailsService } from "./emails.service";
import { recategoriseFromSummary } from "./incremental-recategorise.helper";
import type { IncrementalSummaryHelperService } from "./incremental-summary-helper.service";
import { LLMSummaryProcessorService } from "./llm-summary-processor.service";

jest.mock("./incremental-recategorise.helper", () => ({
  recategoriseFromSummary: jest.fn(),
  threadNeedsLocalModelRecategorisation: jest.fn().mockReturnValue(false),
}));

/** Builds the service with just the collaborators these tests exercise. */
function makeService(mocks: {
  emailRepository?: unknown;
  emailThreadRepository?: unknown;
  emailsService?: unknown;
  summarizationService?: unknown;
  incrementalAnalysisService?: unknown;
  priorityCacheService?: unknown;
  incrementalSummaryHelper?: unknown;
  categoryShortlistService?: unknown;
  protoCategoriesService?: unknown;
  userEncryptionService?: unknown;
}): LLMSummaryProcessorService {
  return new LLMSummaryProcessorService(
    mocks.emailRepository as Repository<Email>,
    mocks.emailThreadRepository as Repository<EmailThread>,
    {} as Repository<Contact>,
    mocks.emailsService as EmailsService,
    mocks.summarizationService as SummarizationService,
    mocks.incrementalAnalysisService as IncrementalAnalysisService,
    mocks.priorityCacheService as PriorityCacheService,
    {} as ContactTypeClassifierService,
    {} as CloudWatchService,
    (mocks.userEncryptionService ?? {}) as UserEncryptionService,
    mocks.incrementalSummaryHelper as IncrementalSummaryHelperService,
    {} as CategoryRulesService,
    {} as LLMCoreService,
    mocks.categoryShortlistService as CategoryShortlistService,
    mocks.protoCategoriesService as ProtoCategoriesService,
  );
}

describe("LLMSummaryProcessorService.ensureThreadSummaryFresh", () => {
  beforeEach(() => jest.clearAllMocks());

  it("regenerates the FULL summary and advances lastSummarizedAt when the stored summary predates the new email", async () => {
    const emailRepository = { update: jest.fn() };
    const emailThreadRepository = {
      findOne: jest.fn().mockResolvedValue({
        id: "t1",
        lastSummarizedAt: new Date("2026-01-01"),
      }),
      update: jest.fn(),
    };
    const summarizationService = {
      summarizeEmailWithAutoRule: jest.fn().mockResolvedValue({
        summary: "Fresh thread summary reflecting the QA pass",
        sentimentScore: null,
      }),
    };
    const emailsService = {
      getThreadEmails: jest.fn().mockResolvedValue([
        { id: "e1", receivedAt: new Date("2026-01-02") },
        { id: "e2", receivedAt: new Date("2026-01-03") },
      ]),
    };

    const service = makeService({
      emailRepository,
      emailThreadRepository,
      summarizationService,
      emailsService,
    });

    const email = {
      id: "e2",
      emailThreadId: "t1",
      threadId: "pt1",
      // Arrived AFTER the last summarisation → the stored summary is stale.
      receivedAt: new Date("2026-01-03"),
      summary: "old bug summary",
    } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    expect(
      summarizationService.summarizeEmailWithAutoRule,
    ).toHaveBeenCalledWith("user-1", "e2", email);
    // Persisted across every email in the thread (In(...) wraps a FindOperator).
    expect(emailRepository.update).toHaveBeenCalledTimes(1);
    const [whereArg, payload] = emailRepository.update.mock.calls[0];
    expect((whereArg.id as { value: string[] }).value).toEqual(
      expect.arrayContaining(["e1", "e2"]),
    );
    expect(payload).toEqual(
      expect.objectContaining({
        summary: "Fresh thread summary reflecting the QA pass",
        summarySource: "llm",
      }),
    );
    // lastSummarizedAt advanced to the newest email in the thread.
    expect(emailThreadRepository.update).toHaveBeenCalledWith(
      { id: "t1" },
      { lastSummarizedAt: new Date("2026-01-03") },
    );
    // In-memory summary updated so the immediate caller reads it.
    expect(email.summary).toBe("Fresh thread summary reflecting the QA pass");
  });

  it("stores the phishing verdict from the full re-summarisation (#1090)", async () => {
    const emailRepository = { update: jest.fn() };
    const verdict = {
      confidence: "high" as const,
      reason:
        "The sender name claims to be Twilio SendGrid but the email comes from botmd.io.",
    };
    const service = makeService({
      emailRepository,
      emailThreadRepository: {
        findOne: jest
          .fn()
          .mockResolvedValue({ id: "t1", lastSummarizedAt: null }),
        update: jest.fn(),
      },
      summarizationService: {
        summarizeEmailWithAutoRule: jest.fn().mockResolvedValue({
          summary: "Your sending is paused.",
          sentimentScore: null,
          phishingSignal: verdict,
        }),
      },
      emailsService: {
        getThreadEmails: jest
          .fn()
          .mockResolvedValue([
            { id: "e1", receivedAt: new Date("2026-11-24") },
          ]),
      },
    });
    const email = {
      id: "e1",
      emailThreadId: "t1",
      threadId: "pt1",
      receivedAt: new Date("2026-11-24"),
      summary: null,
    } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    const [, payload] = emailRepository.update.mock.calls[0];
    expect(payload).toEqual(
      expect.objectContaining({
        phishingConfidence: "high",
        phishingReason: verdict.reason,
        phishingCheckedAt: expect.any(Date),
      }),
    );
    expect(email.phishingConfidence).toBe("high");
  });

  it("clears a stale phishing verdict when the fresh analysis finds none", async () => {
    const emailRepository = { update: jest.fn() };
    const service = makeService({
      emailRepository,
      emailThreadRepository: {
        findOne: jest
          .fn()
          .mockResolvedValue({ id: "t1", lastSummarizedAt: null }),
        update: jest.fn(),
      },
      summarizationService: {
        summarizeEmailWithAutoRule: jest.fn().mockResolvedValue({
          summary: "Invoice attached.",
          sentimentScore: null,
          phishingSignal: null,
        }),
      },
      emailsService: {
        getThreadEmails: jest
          .fn()
          .mockResolvedValue([
            { id: "e1", receivedAt: new Date("2026-11-24") },
          ]),
      },
    });
    const email = {
      id: "e1",
      emailThreadId: "t1",
      threadId: "pt1",
      receivedAt: new Date("2026-11-24"),
      summary: null,
    } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    const [, payload] = emailRepository.update.mock.calls[0];
    expect(payload).toEqual(
      expect.objectContaining({
        phishingConfidence: null,
        phishingReason: null,
      }),
    );
  });

  it("keeps the stored verdict when the analysis gave none at all", async () => {
    const emailRepository = { update: jest.fn() };
    const service = makeService({
      emailRepository,
      emailThreadRepository: {
        findOne: jest
          .fn()
          .mockResolvedValue({ id: "t1", lastSummarizedAt: null }),
        update: jest.fn(),
      },
      summarizationService: {
        summarizeEmailWithAutoRule: jest.fn().mockResolvedValue({
          summary: "Your sending is paused.",
          sentimentScore: null,
          phishingSignal: null,
          phishingVerdictMissing: true,
        }),
      },
      emailsService: {
        getThreadEmails: jest
          .fn()
          .mockResolvedValue([
            { id: "e1", receivedAt: new Date("2026-11-24") },
          ]),
      },
    });
    const email = {
      id: "e1",
      emailThreadId: "t1",
      threadId: "pt1",
      receivedAt: new Date("2026-11-24"),
      summary: null,
      phishingConfidence: "high",
    } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    const [, payload] = emailRepository.update.mock.calls[0];
    expect(payload).not.toHaveProperty("phishingConfidence");
    expect(payload).not.toHaveProperty("phishingCheckedAt");
    expect(email.phishingConfidence).toBe("high");
  });

  it("is a no-op when the stored summary already covers the new email", async () => {
    const emailThreadRepository = {
      findOne: jest.fn().mockResolvedValue({
        id: "t1",
        lastSummarizedAt: new Date("2026-01-05"),
      }),
      update: jest.fn(),
    };
    const summarizationService = { summarizeEmailWithAutoRule: jest.fn() };

    const service = makeService({
      emailRepository: { update: jest.fn() },
      emailThreadRepository,
      summarizationService,
      emailsService: { getThreadEmails: jest.fn() },
    });

    const email = {
      id: "e1",
      emailThreadId: "t1",
      threadId: "pt1",
      // At or before lastSummarizedAt → the stored summary already covers it.
      receivedAt: new Date("2026-01-04"),
      summary: "already-fresh summary",
    } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    expect(
      summarizationService.summarizeEmailWithAutoRule,
    ).not.toHaveBeenCalled();
    expect(emailThreadRepository.update).not.toHaveBeenCalled();
    expect(email.summary).toBe("already-fresh summary");
  });

  it("does nothing for an email with no thread", async () => {
    const summarizationService = { summarizeEmailWithAutoRule: jest.fn() };
    const service = makeService({ summarizationService });
    const email = { id: "e1", emailThreadId: null } as unknown as Email;

    await service.ensureThreadSummaryFresh(email, "user-1", "worker-1");

    expect(
      summarizationService.summarizeEmailWithAutoRule,
    ).not.toHaveBeenCalled();
  });
});

describe("LLMSummaryProcessorService.tryIncrementalAnalysis ordering", () => {
  beforeEach(() => jest.clearAllMocks());

  it("refreshes the full summary BEFORE re-categorising, and never uses the lossy incremental update", async () => {
    const incrementalSummaryHelper = {
      getThreadSummary: jest.fn().mockResolvedValue("existing summary"),
      updateSummaryIncrementally: jest.fn(),
    };
    const priorityCacheService = {
      getUserContexts: jest.fn().mockResolvedValue([]),
    };
    const incrementalAnalysisService = {
      formatThreadContextForIncremental: jest.fn().mockReturnValue(""),
      checkIfRecalcNeeded: jest.fn().mockResolvedValue({
        needsFullRecalc: false,
        reason: "no material change",
        suggestedUrgencyDelta: 0,
      }),
    };
    const emailsService = { getThreadEmails: jest.fn().mockResolvedValue([]) };

    const service = makeService({
      emailThreadRepository: { update: jest.fn() },
      emailsService,
      incrementalAnalysisService,
      priorityCacheService,
      incrementalSummaryHelper,
    });

    // ensureThreadSummaryFresh does its own DB work; stub it so we can assert
    // it runs before recategoriseFromSummary.
    const ensureFresh = jest
      .spyOn(service, "ensureThreadSummaryFresh")
      .mockResolvedValue(undefined);

    const thread = {
      id: "t1",
      categoryId: "cat-1",
      urgencyScore: 40,
      priorityExplanation: {
        score: 50,
        breakdown: [{ factor: "Sender", value: 10, description: "known" }],
      },
    } as unknown as EmailThread;
    const email = {
      id: "e1",
      emailThreadId: "t1",
      threadId: "pt1",
      from: "a@b.com",
      subject: "Re: bug",
      body: "QA Status: Pass",
      receivedAt: new Date("2026-01-03"),
    } as unknown as Email;
    const tracker = {
      startPhase: jest.fn(),
      endPhase: jest.fn(),
      finish: jest.fn(),
    } as unknown as JobPerformanceTracker;

    const result = await service.tryIncrementalAnalysis({
      thread,
      email,
      forceRecalculate: false,
      userId: "user-1",
      workerId: "worker-1",
      tracker,
    });

    expect(result.handled).toBe(true);
    // The lossy incremental append is no longer used before categorisation.
    expect(
      incrementalSummaryHelper.updateSummaryIncrementally,
    ).not.toHaveBeenCalled();
    // The full summary refresh runs before the re-categorisation reads it.
    expect(ensureFresh).toHaveBeenCalledWith(email, "user-1", "worker-1");
    expect(recategoriseFromSummary).toHaveBeenCalledTimes(1);
    expect(ensureFresh.mock.invocationCallOrder[0]).toBeLessThan(
      (recategoriseFromSummary as jest.Mock).mock.invocationCallOrder[0],
    );
  });

  it("hands the re-categoriser the same shortlist + proto-category inputs as the priority path", async () => {
    const categoryShortlistService = {
      isShortlistEnabled: jest.fn(),
      getShortlistWithMeta: jest.fn(),
    };
    const protoCategoriesService = {
      findActiveByUser: jest.fn().mockResolvedValue([{ id: "proto-1" }]),
    };
    const service = makeService({
      emailThreadRepository: { update: jest.fn() },
      emailsService: { getThreadEmails: jest.fn().mockResolvedValue([]) },
      incrementalAnalysisService: {
        formatThreadContextForIncremental: jest.fn().mockReturnValue(""),
        checkIfRecalcNeeded: jest.fn().mockResolvedValue({
          needsFullRecalc: false,
          reason: "same topic",
          suggestedUrgencyDelta: 0,
        }),
      },
      priorityCacheService: {
        getUserContexts: jest.fn().mockResolvedValue([]),
      },
      incrementalSummaryHelper: {
        getThreadSummary: jest.fn().mockResolvedValue("existing summary"),
      },
      categoryShortlistService,
      protoCategoriesService,
    });
    jest.spyOn(service, "ensureThreadSummaryFresh").mockResolvedValue();

    await service.tryIncrementalAnalysis({
      thread: {
        id: "t1",
        categoryId: "cat-1",
        urgencyScore: 40,
        priorityExplanation: {
          score: 50,
          breakdown: [{ factor: "Sender", value: 10, description: "known" }],
        },
      } as unknown as EmailThread,
      email: {
        id: "e1",
        emailThreadId: "t1",
        threadId: "pt1",
        from: "a@b.com",
        subject: "Re: bug",
        body: "new comment",
        receivedAt: new Date("2026-01-03"),
      } as unknown as Email,
      forceRecalculate: false,
      userId: "user-1",
      workerId: "worker-1",
      tracker: {
        startPhase: jest.fn(),
        endPhase: jest.fn(),
        finish: jest.fn(),
      } as unknown as JobPerformanceTracker,
    });

    const [deps] = (recategoriseFromSummary as jest.Mock).mock.calls[0];
    expect(deps.categoryShortlistService).toBe(categoryShortlistService);
    await expect(deps.getProtoCategories("user-1")).resolves.toEqual([
      { id: "proto-1" },
    ]);
    expect(protoCategoriesService.findActiveByUser).toHaveBeenCalledWith(
      "user-1",
    );
  });
});

describe("LLMSummaryProcessorService background summary save", () => {
  const save = async (result: Record<string, unknown>) => {
    const emailRepository = { update: jest.fn() };
    const service = makeService({
      emailRepository,
      emailsService: {
        getThreadEmails: jest.fn().mockResolvedValue([{ id: "e1" }]),
      },
    });
    const email = { id: "e1", threadId: "pt1", from: "" } as unknown as Email;
    await (
      service as unknown as {
        persistSingleSummaryResult: (
          batchId: string,
          result: unknown,
          jobEntry: unknown,
        ) => Promise<boolean>;
      }
    ).persistSingleSummaryResult(
      "batch-1",
      {
        emailId: "e1",
        email,
        summary: "Your sending is paused.",
        sentimentScore: null,
        actionItems: null,
        meetingProposal: null,
        error: null,
        ...result,
      },
      { userId: "user-1", emailId: "e1", email },
    );
    return emailRepository.update.mock.calls[0][1];
  };

  it("stores the verdict and marks the email checked", async () => {
    const payload = await save({
      phishingConfidence: "high",
      phishingReason: "Claims to be SendGrid.",
    });

    expect(payload).toEqual(
      expect.objectContaining({
        phishingConfidence: "high",
        phishingCheckedAt: expect.any(Date),
      }),
    );
  });

  it("stores the verdict for an incremental update too, so new mail in a summarised thread is checked", async () => {
    const payload = await save({
      incremental: true,
      phishingConfidence: null,
      phishingReason: null,
      phishingVerdictMissing: false,
    });

    expect(payload).toEqual(
      expect.objectContaining({
        phishingConfidence: null,
        phishingCheckedAt: expect.any(Date),
      }),
    );
  });

  it("keeps the stored verdict when the analysis gave none at all", async () => {
    const payload = await save({
      phishingConfidence: null,
      phishingReason: null,
      phishingVerdictMissing: true,
    });

    expect(payload).not.toHaveProperty("phishingConfidence");
    expect(payload).not.toHaveProperty("phishingCheckedAt");
  });
});

describe("LLMSummaryProcessorService incremental summary", () => {
  it("runs the phishing check on the new email alongside the incremental summary", async () => {
    const summarizationService = {
      checkEmailForPhishing: jest.fn().mockResolvedValue({
        phishingSignal: { confidence: "medium", reason: "Lookalike domain" },
        phishingVerdictMissing: false,
      }),
      summarizeEmailWithAutoRule: jest.fn(),
    };
    const service = makeService({
      summarizationService,
      incrementalSummaryHelper: {
        computeIncrementalSummary: jest
          .fn()
          .mockResolvedValue("Updated summary"),
      },
      userEncryptionService: {
        withUserKey: (_userId: string, run: () => unknown) => run(),
      },
    });
    const email = { id: "e2", threadId: "pt1" } as unknown as Email;

    const [result] = await (
      service as unknown as {
        fireSummaryLlmCalls: (
          batchId: string,
          jobs: unknown[],
          rulesMap: Map<string, unknown>,
          tracker: unknown,
        ) => Promise<Array<Record<string, unknown>>>;
      }
    ).fireSummaryLlmCalls(
      "batch-1",
      [{ userId: "user-1", emailId: "e2", email }],
      new Map(),
      { startPhase: jest.fn(), endPhase: jest.fn() },
    );

    expect(summarizationService.checkEmailForPhishing).toHaveBeenCalledWith(
      "user-1",
      email,
    );
    expect(
      summarizationService.summarizeEmailWithAutoRule,
    ).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      incremental: true,
      summary: "Updated summary",
      phishingConfidence: "medium",
      phishingReason: "Lookalike domain",
      phishingVerdictMissing: false,
    });
  });
});
