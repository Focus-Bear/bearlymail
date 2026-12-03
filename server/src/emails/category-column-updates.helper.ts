import type { Logger } from "@nestjs/common";
import type { Repository } from "typeorm";

import type { CategoryRuleTraceSnapshot } from "../category-rules/category-rules.types";
import type { AiDecisionProvider } from "../constants/ai-decision-provider.constants";
import { EmailThread } from "../database/entities/email-thread.entity";
import { alignWorkItemCategoryAfterWrite } from "../work-items/work-item-thread.helper";
import type { CategoryDecisionTrace } from "./category-decision-trace.types";
import {
  PRIORITY_CATEGORY_SOURCE,
  updateThreadCategoryWithPrecedence,
} from "./category-precedence.helper";

/**
 * Builds the conditional category columns for a thread update during priority
 * persistence. Kept as a pure helper so the conditional spreads don't push
 * `persistPriorityToThread` over the complexity/line budgets.
 *
 * - `categoryId`: written whenever resolved (including `null`, so re-categorising
 *   a thread as "Other" clears the previous UUID). Only `undefined` leaves the
 *   column untouched.
 * - `categorySource`: set to the writer's source (`"rule"` when a matched
 *   category rule supplied the category, else `"priority"`) when a real
 *   category was picked, otherwise cleared to `null` so we don't leave a stale
 *   source. The stored value is what the precedence guard ranks on later.
 * - `categoryRuleTrace`: only written when a snapshot was computed (the
 *   single-email refiner); `undefined` leaves the column untouched so the batch
 *   path can't clobber a previously-captured snapshot with null.
 * - `categoryDecisionProvider`: the AI engine that picked the category, kept
 *   only alongside an AI (`priority`) source; a rule or "Other" write clears it
 *   so a stale provider never outlives the decision it described.
 */
export function buildCategoryColumnUpdates(
  categoryId: string | null,
  finalCategory: string | null,
  categoryRuleTrace: CategoryRuleTraceSnapshot | null | undefined,
  writerSource: "rule" | "priority" = "priority",
  decisionProvider: AiDecisionProvider | null = null,
): Partial<EmailThread> {
  const categorySource =
    finalCategory && finalCategory !== "Other" ? writerSource : null;
  return {
    ...(categoryId !== undefined ? { categoryId } : {}),
    categorySource,
    categoryDecisionProvider:
      categorySource === PRIORITY_CATEGORY_SOURCE ? decisionProvider : null,
    ...(categoryRuleTrace !== undefined ? { categoryRuleTrace } : {}),
  };
}

/**
 * Writes the LLM priority path's category columns through the precedence
 * guard, in a separate update from the priority columns: a category the user
 * pinned (or a rule decided, when this run's category came from the LLM alone)
 * must not be moved by a later automated re-run — but the priority result
 * still applies. Writes as source 'rule' when the matched rule's authoritative
 * categoryId won the resolution, else 'priority'.
 */
export async function persistLlmCategoryWithPrecedence(
  repository: Repository<EmailThread>,
  logger: Logger,
  args: {
    emailThreadId: string;
    workerId: string;
    ruleCategoryId: string | null;
    categoryRuleTrace: CategoryRuleTraceSnapshot | null | undefined;
    categoryId: string | null;
    finalCategory: string | null;
    protoCategoryId: string | null;
    resolvedCategoryExplanation: string | null;
    decisionTrace: CategoryDecisionTrace;
    /** AI engine that picked the category; ignored when a rule supplied it. */
    decisionProvider?: AiDecisionProvider | null;
  },
): Promise<void> {
  const { emailThreadId, workerId, categoryId } = args;
  const writerSource: "rule" | "priority" =
    args.ruleCategoryId != null && categoryId === args.ruleCategoryId
      ? "rule"
      : "priority";
  const applied = await updateThreadCategoryWithPrecedence(repository, {
    where: { id: emailThreadId },
    source: writerSource,
    set: {
      categoryExplanation: args.resolvedCategoryExplanation,
      protoCategoryId: args.protoCategoryId,
      categoryDecisionTrace: args.decisionTrace,
      ...buildCategoryColumnUpdates(
        categoryId,
        args.finalCategory,
        args.categoryRuleTrace,
        writerSource,
        args.decisionProvider ?? null,
      ),
    },
  });
  await alignWorkItemCategoryAfterWrite(repository, emailThreadId);
  if (applied === 0) {
    logger.log(
      `[Worker ${workerId}] Category write blocked by precedence for thread ${emailThreadId} (source=${writerSource} cannot override the stored categorySource, or a newer email in the thread decides it) — priority updated, category kept`,
    );
  }
}

/**
 * Records a category decision trace WITHOUT touching the category columns —
 * for an automated re-evaluation whose verdict left the category as it was
 * (unchanged, or "Other"/failed and therefore kept). Goes through the same
 * precedence guard as a real category write, as source `priority`: a
 * user-pinned or rule-decided category keeps its own trace, since the
 * re-evaluation could not have moved it and was not the decision that set it.
 */
export async function persistCategoryDecisionTraceOnly(
  repository: Repository<EmailThread>,
  logger: Logger,
  args: {
    emailThreadId: string;
    workerId: string;
    decisionTrace: CategoryDecisionTrace;
  },
): Promise<void> {
  const { emailThreadId, workerId, decisionTrace } = args;
  const applied = await updateThreadCategoryWithPrecedence(repository, {
    where: { id: emailThreadId },
    source: "priority",
    set: { categoryDecisionTrace: decisionTrace },
  });
  if (applied === 0) {
    logger.log(
      `[Worker ${workerId}] Trace-only category write blocked by precedence for thread ${emailThreadId} (stored categorySource outranks priority, or a newer email in the thread decides it) — existing trace kept`,
    );
  }
}
