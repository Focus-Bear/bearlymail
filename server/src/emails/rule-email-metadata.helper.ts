import type { EmailMetadata } from "../category-rules/category-rules.types";
import { BODY_PREVIEW_LENGTHS } from "../constants/llm-constants";
import { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import {
  buildGithubCategorySignals,
  type GithubCategorySignals,
  withoutUnsettledGithubFacts,
} from "../github/github-category-signals.helper";
import { buildRuleMatchText } from "../llm/email-content-cleaner";
import { resolveNotificationSubtype } from "../utils/notification-subtype.util";
import { githubSignalsEmailFields } from "./email-github-signals.helper";

/**
 * Builds the metadata used to evaluate deterministic category/priority rules
 * against an email. Shared so the single and batch refine paths match emails
 * identically.
 *
 * The notification subtype is resolved from the RAW body + HTML (href included)
 * rather than the href-stripped `bodyTextForMatch`, so rules keyed on the
 * sub-stream (e.g. GitHub PR vs issue) still match reliably. `github` carries
 * the resolved GitHub facts (see `GithubCategorySignalsService`) when the
 * caller has them; omit it and rules with `github*` conditions cannot match.
 */
export function buildRuleEmailMetadata(
  email: Email,
  github?: GithubCategorySignals | null,
): EmailMetadata {
  return {
    ...(github !== undefined && { github }),
    from: email.from || "",
    subject: email.subject || "",
    bodyTextForMatch: buildRuleMatchText(
      email.body || "",
      email.htmlBody,
      BODY_PREVIEW_LENGTHS.RULE_MATCH,
    ),
    notificationSubtype:
      resolveNotificationSubtype({
        from: email.from || "",
        subject: email.subject || "",
        body: email.body,
        htmlBody: email.htmlBody,
      }) ?? undefined,
  };
}

/**
 * {@link buildRuleEmailMetadata} with the GitHub facts the thread ALREADY
 * caches, for the paths that match rules without refreshing the metadata (batch
 * apply, rule-based LLM skip, re-categorisation). Without them a rule pinned to
 * a GitHub fact (author kind, state, board status, labels) can never match
 * there. Facts the cached fetch cannot vouch for are dropped (see
 * {@link withoutUnsettledGithubFacts}).
 */
export function buildRuleEmailMetadataFromThread(
  email: Email,
  thread: Pick<EmailThread, "githubMetadata"> | null | undefined,
): EmailMetadata {
  const signals = buildGithubCategorySignals(
    githubSignalsEmailFields(email),
    thread?.githubMetadata ?? null,
  );
  return buildRuleEmailMetadata(email, withoutUnsettledGithubFacts(signals));
}
