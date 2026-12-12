import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash } from "crypto";
import type { PgBoss } from "pg-boss";
import { Repository } from "typeorm";

import { CloudWatchService } from "../aws/cloudwatch.service";
import { findCategoryContextIdByName } from "../category-rules/category-rules-validate.helper";
import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import {
  ContextKey,
  UserContext,
} from "../database/entities/user-context.entity";
import { isJevDecisionsAvailable } from "../llm/jev-decisions/jev-decision-client";
import { assignFamily } from "../local-model/category-family";
import { LocalModelDebugSnapshot } from "../local-model/local-model.types";
import { LocalModelInferenceService } from "../local-model/local-model-inference.service";
import { buildLocalModelInput } from "../local-model/local-model-input";
import { LocalModelSupervisionService } from "../local-model/local-model-supervision.service";
import { bandMidpointScore } from "../local-model/priority-band";
import { getJobPriority } from "../queue/job-priorities";
import { parseCategoryName } from "../utils/category-name.util";
import { alignWorkItemCategoryAfterWrite } from "../work-items/work-item-thread.helper";
import { BackgroundSummaryQueueService } from "./background-summary-queue.service";
import {
  analyzedEmailFromEmail,
  localModelDecisionTrace,
} from "./category-decision-trace.helper";
import { updateThreadCategoryWithPrecedence } from "./category-precedence.helper";
import { applyEmergencyDelivery } from "./emergency-delivery.helper";
import { detectExplicitUrgency } from "./explicit-urgency.helper";
import { hasGithubMentionSignal } from "./github-mention-priority.helper";

const THREAD_ID_PREVIEW_LENGTH = 8;
const METRIC_LOCAL_MODEL_SKIP = "LocalModelSkip";
const HOLDOUT_HASH_HEX_LENGTH = 8;
const HOLDOUT_BUCKETS = 100;

/**
 * Promotion path for the local category/priority model (issue: promote local
 * model). Priority and category are independent heads: a confident priority
 * head (`priorityFallback=false`) is enough to write a band-midpoint priority
 * score WITHOUT an LLM call and tag the thread `prioritySource='local'`. The
 * category is applied alongside when it resolves to one of the user's real
 * categories (exact name match, or a confident FAMILY head narrowing to a
 * single-category family), OR when the category head is confidently "Other"
 * (no real category, but the model is sure).
 *
 * When the category head resolves to no real user category (whether the head
 * was UNconfident, `categoryFallback=true`, or confidently "Other"), the thread
 * is NOT sent to the (expensive) `analyze_priority` LLM just to categorise it.
 * Instead an `escalate-category` job is enqueued immediately: it ensures a
 * thread summary exists then runs the cheap category-only `categorise_summary`
 * call (see `recategoriseFromSummary`) to give the thread a real category
 * without waiting for a summary job that may never run. The confident local
 * priority is kept — only the category is resolved by an LLM, and by the
 * cheapest one. The background-summary path re-categorisation stays as a
 * best-effort backstop; both are idempotent and converge.
 *
 * An unconfident priority head, a cold-start user with no model, or any error
 * returns false so the caller runs the LLM. That remainder is the holdout: it
 * still flows through the LLM and the shadow comparison, which is how we keep
 * measuring the model and gather the next round of training failures. Gated by
 * `LOCAL_MODEL_LIVE_ENABLED`; never throws.
 *
 * Jev outranks the local model: while Jev decisions are available the local
 * model never decides, and priority goes to the Jev-first `analyze_priority`
 * call. Its high-priority accuracy was too low to trust (2026-10-18); it is
 * only a fallback for deployments without Jev. Shadow comparison still runs.
 */
@Injectable()
export class LocalModelPromotionService {
  private readonly logger = new Logger(LocalModelPromotionService.name);

  constructor(
    @InjectRepository(EmailThread)
    private readonly emailThreadRepository: Repository<EmailThread>,
    @InjectRepository(UserContext)
    private readonly userContextRepository: Repository<UserContext>,
    private readonly inferenceService: LocalModelInferenceService,
    private readonly supervisionService: LocalModelSupervisionService,
    private readonly cloudWatchService: CloudWatchService,
    private readonly backgroundSummaryQueueService: BackgroundSummaryQueueService,
    @Inject(INJECT_TOKENS.PG_BOSS) private readonly boss: PgBoss,
    private readonly configService: ConfigService,
  ) {}

  private isJevAvailable(): boolean {
    return isJevDecisionsAvailable((key) =>
      this.configService.get<string>(key),
    );
  }

  /**
   * Decision + apply entry point shared by the single and batch refine paths.
   * Returns true when the local model handled the email (caller must NOT run the
   * LLM); false to fall through to the LLM. Never throws.
   */
  async tryHandle(
    userId: string,
    email: Email,
    thread: EmailThread | null,
    workerId: string,
  ): Promise<boolean> {
    if (
      !this.inferenceService.isLiveEnabled ||
      this.isJevAvailable() ||
      !email.emailThreadId ||
      !thread
    ) {
      return false;
    }
    // The model's high-priority recall is weak; an explicitly urgent email
    // always gets the LLM's judgement rather than a confident Low (#560); a
    // GitHub mention of the user goes there too, where it is held at Urgent.
    if (detectExplicitUrgency(email) || hasGithubMentionSignal(email, thread)) {
      return false;
    }
    try {
      const prediction = await this.inferenceService.predict(
        userId,
        buildLocalModelInput(email),
      );
      if (!prediction) {
        return false;
      }

      // Priority must always be confident to skip the (expensive) LLM.
      if (prediction.priorityFallback) {
        return false;
      }

      // Resolve the category: direct name match, else a confident FAMILY head
      // narrows to that family (two-stage). A null category is fine — priority
      // is applied and the thread lands in "Other". If the category head was
      // UNconfident (categoryFallback), the deferred summary-based
      // re-categorisation will classify it later with the cheap
      // `categorise_summary` call (persisted `localModelDebug.categoryFallback`
      // is the signal); we never spend `analyze_priority` just for the category.
      const categoryId = await this.resolveCategoryId(userId, prediction);

      // Adaptive supervision: divert a per-category sample of would-be-applied
      // threads to the LLM so applied accuracy can be scored against it (the
      // shadow comparison logs local-vs-LLM agreement and feeds the sample back
      // into the per-category rate). The rate starts high and adapts down as the
      // category proves accurate — see LocalModelSupervisionService.
      const holdoutRate = await this.supervisionService.getSampleRatePercent(
        userId,
        prediction.category,
      );
      if (
        holdoutRate > 0 &&
        this.isHoldoutSample(email.emailThreadId, holdoutRate)
      ) {
        this.logger.log(
          JSON.stringify({
            event: "local_model_applied_eval",
            userId,
            threadId: email.emailThreadId,
            localCategory: prediction.category,
            localCategoryResolved: categoryId != null,
            localPriorityBand: prediction.priorityBand,
            categoryFallback: prediction.categoryFallback,
            note: "diverted to LLM for applied-accuracy measurement",
          }),
        );
        return false;
      }

      await this.applyPrediction({
        email,
        thread,
        prediction,
        categoryId,
        userId,
        workerId,
      });
      await this.cloudWatchService.putMetric(METRIC_LOCAL_MODEL_SKIP, 1);
      const categoryLabel = categoryId
        ? prediction.category
        : this.unresolvedCategoryLabel(prediction.categoryFallback);
      this.logger.log(
        `[Worker ${workerId}] Skipped analyze_priority via local model (category="${categoryLabel}" band=${prediction.priorityBand}) for email ${email.id}`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `[Worker ${workerId}] Local model promotion failed for email ${email.id}; falling back to LLM`,
        error,
      );
      return false;
    }
  }

  /**
   * Resolve the model's predicted category to a user category id. Direct
   * exact-name match first; failing that, a confident FAMILY head lets us
   * narrow to that family (two-stage): if the family holds exactly one of the
   * user's categories, use it; otherwise require an exact name match within the
   * family. Never invents a category — returns null when nothing resolves.
   */
  private async resolveCategoryId(
    userId: string,
    prediction: NonNullable<
      Awaited<ReturnType<LocalModelInferenceService["predict"]>>
    >,
  ): Promise<string | null> {
    const direct = await findCategoryContextIdByName(
      this.userContextRepository,
      userId,
      prediction.category,
    );
    if (direct) {
      return direct;
    }
    if (prediction.familyFallback) {
      return null;
    }
    const contexts = await this.userContextRepository.find({
      where: { userId, contextKey: ContextKey.EMAIL_CATEGORY },
      select: { contextId: true, contextValue: true },
    });
    const inFamily = contexts.filter(
      (ctx) =>
        ctx.contextValue &&
        assignFamily(parseCategoryName(ctx.contextValue)) === prediction.family,
    );
    // A confident family whose threads all map to a single user category lets us
    // apply that category. Exact-name matching within the family would be dead
    // code — the direct name lookup above already tried (and failed) that.
    if (inFamily.length === 1) {
      return inFamily[0].contextId;
    }
    return null;
  }

  /**
   * Deterministic per-thread sampler for the applied-accuracy holdout: stable
   * across re-runs (hash of the thread id, not random) so the same thread is
   * always in or out of the sample at a given rate.
   */
  private isHoldoutSample(threadId: string, rate: number): boolean {
    const hash = createHash("md5")
      .update(threadId)
      .digest("hex")
      .slice(0, HOLDOUT_HASH_HEX_LENGTH);
    return parseInt(hash, 16) % HOLDOUT_BUCKETS < rate;
  }

  /**
   * Debug snapshot for a thread the local model decided: decidedBy='local' and
   * no LLM answer to compare against, so the agree fields are null/false (this
   * thread never ran the LLM).
   */
  private buildAppliedDebugSnapshot(
    prediction: NonNullable<
      Awaited<ReturnType<LocalModelInferenceService["predict"]>>
    >,
  ): LocalModelDebugSnapshot {
    return {
      evaluatedAt: new Date().toISOString(),
      decidedBy: "local",
      category: prediction.category,
      family: prediction.family,
      categoryConfidence: prediction.categoryConfidence,
      categoryMargin: prediction.categoryMargin,
      categoryFallback: prediction.categoryFallback,
      familyConfidence: prediction.familyConfidence,
      familyFallback: prediction.familyFallback,
      priorityBand: prediction.priorityBand,
      priorityConfidence: prediction.priorityConfidence,
      priorityFallback: prediction.priorityFallback,
      llmCategory: null,
      llmPriorityBand: null,
      categoryAgree: false,
      priorityAgree: false,
      llmFamily: null,
      familyAgree: null,
    };
  }

  /** Short label for the unresolved-category log line. Both cases escalate to
   * the cheap LLM categorisation rather than parking in "Other". */
  private unresolvedCategoryLabel(categoryFallback: boolean): string {
    return categoryFallback
      ? "Other (escalating to LLM categorisation)"
      : "Other (no user match, escalating to LLM categorisation)";
  }

  /** Category explanation when the model applied priority but no real category. */
  private unresolvedCategoryExplanation(prediction: {
    priorityBand: string;
    category: string;
    categoryFallback: boolean;
  }): string {
    return prediction.categoryFallback
      ? `Local model applied priority "${prediction.priorityBand}" (confident); category uncertain — escalated to LLM categorisation.`
      : `Local model applied priority "${prediction.priorityBand}" (confident); category "${prediction.category}" matched no user category — escalated to LLM categorisation.`;
  }

  private async applyPrediction(args: {
    email: Email;
    thread: EmailThread;
    prediction: NonNullable<
      Awaited<ReturnType<LocalModelInferenceService["predict"]>>
    >;
    categoryId: string | null;
    userId: string;
    workerId: string;
  }): Promise<void> {
    const { email, thread, prediction, categoryId, userId, workerId } = args;
    const emailThreadId = email.emailThreadId as string;

    const finalCategoryId = categoryId;

    const decisionTrace = localModelDecisionTrace({
      decidedAt: new Date().toISOString(),
      prediction,
      categoryId,
      finalCategoryId,
      analyzedEmail: analyzedEmailFromEmail(email),
    });

    const score = bandMidpointScore(prediction.priorityBand);
    const priorityExplanation = {
      score,
      breakdown: [
        {
          factor: "🧠 Local model",
          value: score,
          description: `Priority band "${prediction.priorityBand}" predicted by the local model (category "${prediction.category}")`,
        },
      ],
      dimensions: {
        urgency: { score: 0, reasons: ["Set by local model prediction"] },
        goalAlignment: { score: 0, reasons: [] },
        vipContact: { score: 0, reasons: [] },
        sentiment: { score: 0, type: "neutral", reasons: [] },
      },
      calculatedAt: new Date().toISOString(),
    };

    const localModelDebug = this.buildAppliedDebugSnapshot(prediction);

    await this.emailThreadRepository.update(
      { id: emailThreadId },
      {
        priorityScore: score,
        prioritySource: "local" as const,
        priorityExplanation,
        localModelDebug,
        isProcessingPriority: false,
        aiProcessingDeferred: false,
      },
    );

    // Category columns go through the precedence guard: the local model may
    // replace a previous automated pick but never a user- or rule-pinned one.
    const applied = await updateThreadCategoryWithPrecedence(
      this.emailThreadRepository,
      {
        where: { id: emailThreadId },
        source: "local",
        set: {
          categoryId: finalCategoryId,
          categoryExplanation: finalCategoryId
            ? `Local model (confident): category "${prediction.category}", priority "${prediction.priorityBand}"`
            : this.unresolvedCategoryExplanation(prediction),
          categorySource: "local" as const,
          categoryDecisionTrace: decisionTrace,
        },
      },
    );
    await alignWorkItemCategoryAfterWrite(
      this.emailThreadRepository,
      emailThreadId,
    );
    if (applied === 0) {
      this.logger.log(
        `[Worker ${workerId}] Local-model category write blocked by precedence for thread ${emailThreadId} (user/rule pinned) — priority updated, category kept`,
      );
    } else if (finalCategoryId == null) {
      // The local model applied priority but abstained on category (the thread
      // now sits in categorySource 'local', categoryId null). Escalate to the
      // LLM immediately rather than waiting for a summary job that may never run.
      await this.enqueueCategoryEscalation(
        userId,
        email.id,
        emailThreadId,
        workerId,
      );
    }

    await applyEmergencyDelivery(this.emailThreadRepository, {
      emailThreadId,
      userId,
      finalScore: score,
      isBatched: thread.isBatched ?? true,
    });

    await this.backgroundSummaryQueueService.maybeQueueBackgroundSummary({
      userId,
      emailId: email.id,
      threadId: emailThreadId,
      priorityScore: score,
    });

    this.logger.log(
      `[Worker ${workerId}] Local-model priority+category applied to thread ${emailThreadId.substring(0, THREAD_ID_PREVIEW_LENGTH)}... score=${score} category="${prediction.category}" (LLM skipped)`,
    );
  }

  /**
   * Enqueue an immediate LLM category escalation for a thread the local model
   * left without a real category. `singletonKey` collapses duplicate enqueues
   * for the same thread (e.g. two refines in flight) to a single job. Best-
   * effort: a queue failure is logged but never fails the promotion — the
   * background-summary re-categorisation remains as the backstop.
   */
  private async enqueueCategoryEscalation(
    userId: string,
    emailId: string,
    emailThreadId: string,
    workerId: string,
  ): Promise<void> {
    try {
      await this.boss.send(
        JOB_NAMES.ESCALATE_CATEGORY,
        { userId, emailThreadId, emailId },
        {
          priority: getJobPriority(JOB_NAMES.ESCALATE_CATEGORY, false),
          singletonKey: `escalate-category-${emailThreadId}`,
        },
      );
      this.logger.log(
        `[Worker ${workerId}] Escalating category to LLM for thread ${emailThreadId.substring(0, THREAD_ID_PREVIEW_LENGTH)}... (local model abstained on category)`,
      );
    } catch (error) {
      this.logger.warn(
        `[Worker ${workerId}] Failed to enqueue category escalation for thread ${emailThreadId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
