import type { CategoryRulesService } from "../category-rules/category-rules.service";
import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import { hasPriorityAnalysis } from "./batch-email-payloads.helper";
import type { GithubSignalsByEmailId } from "./batch-github-facts.helper";
import { USER_CATEGORY_SOURCE } from "./category-precedence.helper";
import { buildRuleEmailMetadata } from "./rule-email-metadata.helper";

export interface RuleCategoryChangeArgs {
  userId: string;
  emails: Email[];
  threadsById: ReadonlyMap<string, EmailThread>;
  githubSignals: GithubSignalsByEmailId;
}

/** The analysed thread whose stored category a rule could replace, if any. */
function rulePreemptableThread(
  email: Email,
  threadsById: ReadonlyMap<string, EmailThread>,
): EmailThread | undefined {
  const thread = email.emailThreadId
    ? threadsById.get(email.emailThreadId)
    : undefined;
  if (!hasPriorityAnalysis(thread)) return undefined;
  // A hand-set category outranks every rule, so a rule match changes nothing.
  if (thread.categorySource === USER_CATEGORY_SOURCE) return undefined;
  return thread;
}

/**
 * Ids of batch emails whose deterministic category rule now files them in a
 * DIFFERENT category from their thread's stored one.
 *
 * The batch triage only asks a model whether an already-scored thread "needs
 * re-analysis", and a triage-preserved email skips the apply step entirely,
 * rules included. So a reply that flips an item's status (a QA pass comment
 * on a bug report) kept the thread's months-old category even though a rule
 * matched it. Rules are free to evaluate, so these emails skip triage and run
 * the full analysis, where the matching rule pins the category.
 */
export async function findEmailsWithChangedRuleCategory(
  categoryRulesService: Pick<
    CategoryRulesService,
    "peekMatchingRuleWithTrace" | "loadRuleEvaluationSet"
  >,
  args: RuleCategoryChangeArgs,
): Promise<Set<string>> {
  const { userId, emails, threadsById, githubSignals } = args;
  const changed = new Set<string>();
  const candidates = emails.flatMap((email) => {
    const thread = rulePreemptableThread(email, threadsById);
    return thread ? [{ email, thread }] : [];
  });
  if (candidates.length === 0) return changed;

  const preloaded = await categoryRulesService.loadRuleEvaluationSet(userId);
  for (const { email, thread } of candidates) {
    const { match } = await categoryRulesService.peekMatchingRuleWithTrace(
      userId,
      buildRuleEmailMetadata(email, githubSignals.get(email.id) ?? null),
      preloaded,
    );
    if (match?.categoryId && match.categoryId !== thread.categoryId) {
      changed.add(email.id);
    }
  }
  return changed;
}
