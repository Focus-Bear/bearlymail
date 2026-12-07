import { In, Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { isGitHubNotificationEmail } from "../github/github.service";
import {
  formatGithubFactsForPrompt,
  type GithubCategorySignals,
} from "../github/github-category-signals.helper";
import type { BatchEmailPayload } from "./batch-email-payloads.helper";
import { settledGithubSignalsFromThread } from "./email-github-signals.helper";

/** A batch email's settled GitHub facts, keyed by email id (GitHub mail only). */
export type GithubSignalsByEmailId = ReadonlyMap<
  string,
  GithubCategorySignals | null
>;

type ThreadGithubFields = Pick<EmailThread, "githubMetadata">;

function githubEmails(emails: Email[]): Email[] {
  return emails.filter((email) => isGitHubNotificationEmail(email.from || ""));
}

/**
 * The settled GitHub facts (see `settledGithubSignalsFromThread`) of every
 * GitHub notification in the batch, from threads already in memory.
 */
export function settledGithubSignalsByEmailId(
  emails: Email[],
  threadsById: ReadonlyMap<string, ThreadGithubFields>,
): GithubSignalsByEmailId {
  return new Map(
    githubEmails(emails).map((email) => [
      email.id,
      settledGithubSignalsFromThread(
        email,
        email.emailThreadId ? threadsById.get(email.emailThreadId) : null,
      ),
    ]),
  );
}

/**
 * {@link settledGithubSignalsByEmailId} for callers without the threads in
 * memory: one query for the GitHub threads' cached metadata, no GitHub API
 * call, and no query at all when the batch has no GitHub mail.
 */
export async function loadSettledGithubSignalsByEmailId(
  emailThreadRepository: Repository<EmailThread>,
  emails: Email[],
): Promise<GithubSignalsByEmailId> {
  const threadIds = [
    ...new Set(
      githubEmails(emails)
        .map((email) => email.emailThreadId)
        .filter((threadId): threadId is string => Boolean(threadId)),
    ),
  ];
  if (threadIds.length === 0) {
    return new Map();
  }
  const threads = await emailThreadRepository.find({
    where: { id: In(threadIds) },
    select: { id: true, githubMetadata: true },
  });
  return settledGithubSignalsByEmailId(
    emails,
    new Map(threads.map((thread) => [thread.id, thread])),
  );
}

/**
 * The payloads with each GitHub email's facts line attached, formatted exactly
 * as the single-email path hands it to the category step.
 */
export function withGithubFacts(
  payloads: BatchEmailPayload[],
  signalsByEmailId: GithubSignalsByEmailId,
): BatchEmailPayload[] {
  return payloads.map((payload) => {
    const signals = signalsByEmailId.get(payload.emailKey);
    return signals
      ? { ...payload, githubFacts: formatGithubFactsForPrompt(signals) }
      : payload;
  });
}
