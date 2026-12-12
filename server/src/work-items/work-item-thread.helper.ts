import { Logger } from "@nestjs/common";
import { In, IsNull, Not, Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import {
  updateThreadCategoryWithPrecedence,
  USER_CATEGORY_SOURCE,
} from "../emails/category-precedence.helper";
import {
  WORK_ITEM_ALIGNED_EXPLANATION,
  WORK_ITEM_CATEGORY_SOURCE,
  WORK_ITEM_GROUPING,
} from "./work-item.constants";
import type { WorkItemEmail, WorkItemRef } from "./work-item.types";
import {
  chooseWorkItemAnchor,
  WorkItemThreadState,
} from "./work-item-anchor.helper";
import { extractWorkItem, fingerprintWorkItemKey } from "./work-item-extractor";

const logger = new Logger("WorkItemThread");

type WorkItemThreadFields = Pick<EmailThread, "id" | "userId" | "workItemKey"> &
  Partial<Pick<EmailThread, "workItemAliasKey" | "githubMentionedAt">>;

/** The saved email being tagged; `id` lets its event be recorded. */
type TaggedEmail = WorkItemEmail & { receivedAt: Date; id?: string };

interface WorkItemGroupRow {
  id: string;
  categoryId: string | null;
  categorySource: string | null;
  lastReceivedAt: Date;
}

/**
 * The one already-known item this notification says it belongs to — a PR's
 * "Fixes #12" or "(#12)" joins issue #12. When it names several items the
 * mailbox already holds (a PR fixing three reported issues), none is picked:
 * joining one of them at random would bury the others' PR.
 */
async function findSingleRelatedItemKey(
  repository: Repository<EmailThread>,
  userId: string,
  ref: WorkItemRef,
): Promise<string | null> {
  if (ref.relatedKeys.length === 0) {
    return null;
  }
  const related = await repository.find({
    where: {
      userId,
      workItemKey: In(ref.relatedKeys.map(fingerprintWorkItemKey)),
    },
    select: { id: true, workItemKey: true },
  });
  const knownKeys = new Set(related.map((thread) => thread.workItemKey));
  return knownKeys.size === 1 ? [...knownKeys][0] : null;
}

/**
 * An already-known item this notification belongs to: the single item it
 * says it is for, else one that answers to its own key as an alias (a PR run
 * email, keyed by the PR's title, finds the PR whose notifications carry
 * that title).
 */
async function findKnownItemKey(
  repository: Repository<EmailThread>,
  userId: string,
  ref: WorkItemRef,
): Promise<string | null> {
  const related = await findSingleRelatedItemKey(repository, userId, ref);
  if (related) {
    return related;
  }
  const aliased = await repository.findOne({
    where: { userId, workItemAliasKey: fingerprintWorkItemKey(ref.key) },
    select: { id: true, workItemKey: true },
  });
  return aliased?.workItemKey ?? null;
}

/**
 * Notifications that arrived under this item's alias before the item itself
 * was known — a PR's Actions runs fail before anyone comments on the PR, and
 * the user is never emailed about opening their own PR — join it now.
 */
async function adoptItemsKeyedByAlias(
  repository: Repository<EmailThread>,
  userId: string,
  aliasKey: string,
  workItemKey: string,
): Promise<void> {
  if (aliasKey === workItemKey) {
    return;
  }
  await repository.update({ userId, workItemKey: aliasKey }, { workItemKey });
}

/** The group a newly keyed thread joins: a known item it belongs to, else its own. */
async function resolveGroupKey(
  repository: Repository<EmailThread>,
  userId: string,
  ref: WorkItemRef,
): Promise<string> {
  return (
    (await findKnownItemKey(repository, userId, ref)) ??
    fingerprintWorkItemKey(ref.key)
  );
}

/**
 * Records what the notification reported, for the item's rolling summary.
 * Goes through the thread repository's manager so callers need only the one
 * repository; skipped when the email has not been saved yet.
 */
async function recordEmailEvent(
  repository: Repository<EmailThread>,
  email: TaggedEmail,
  ref: WorkItemRef,
): Promise<void> {
  if (!email.id) {
    return;
  }
  await repository.manager
    .getRepository(Email)
    .update({ id: email.id }, { workItemEvent: ref.event });
}

/**
 * A category the user picked for an item holds until the item's next
 * notification: the item then follows that notification's category again.
 * Demoting the pin to `work_item` lets the refine run for the new email (and
 * alignment after it) move the item; it does not change any category itself.
 */
async function releaseUserPins(
  repository: Repository<EmailThread>,
  userId: string,
  workItemKey: string,
): Promise<void> {
  await repository.update(
    { userId, workItemKey, categorySource: USER_CATEGORY_SOURCE },
    { categorySource: WORK_ITEM_CATEGORY_SOURCE },
  );
}

/**
 * The inbox lists an item as its newest thread, so a GitHub mention the user
 * has not dealt with yet (archiving clears it) moves to the thread that now
 * stands for the item. Its next priority run then keeps the Urgent floor and
 * the row keeps the mention badge, instead of a later CI run or bot comment on
 * the same PR burying the mention.
 */
async function carryOpenGithubMention(
  repository: Repository<EmailThread>,
  thread: WorkItemThreadFields,
  workItemKey: string,
): Promise<void> {
  if (thread.githubMentionedAt) {
    return;
  }
  const mentioned = await repository.findOne({
    where: {
      userId: thread.userId,
      workItemKey,
      isArchived: false,
      githubMentionedAt: Not(IsNull()),
    },
    order: { githubMentionedAt: "DESC" },
    select: { id: true, githubMentionedAt: true },
  });
  if (!mentioned?.githubMentionedAt || mentioned.id === thread.id) {
    return;
  }
  await repository.update(
    { id: thread.id },
    { githubMentionedAt: mentioned.githubMentionedAt },
  );
  thread.githubMentionedAt = mentioned.githubMentionedAt;
}

/**
 * Tags a thread with the work item its newest email is about. The key is set
 * once — the first notification decides which item a thread belongs to, so a
 * later comment that mentions another issue cannot move it. Called once per
 * newly received email, so it also releases a hand-set category on the item
 * (see {@link releaseUserPins}) and carries an open GitHub mention onto the
 * thread (see {@link carryOpenGithubMention}). Returns the thread's key (null when the email
 * is not a recognised tool notification).
 */
export async function assignWorkItemToThread(
  repository: Repository<EmailThread>,
  thread: WorkItemThreadFields,
  email: TaggedEmail,
): Promise<string | null> {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return null;
  }
  const ref = extractWorkItem(email);
  if (!ref) {
    return thread.workItemKey;
  }
  await recordEmailEvent(repository, email, ref);
  const update: Partial<EmailThread> = {};
  if (!thread.workItemKey) {
    update.workItemKey = await resolveGroupKey(repository, thread.userId, ref);
  }
  const aliasKey = ref.aliasKeys[0];
  if (aliasKey && !thread.workItemAliasKey) {
    update.workItemAliasKey = fingerprintWorkItemKey(aliasKey);
  }
  if (Object.keys(update).length > 0) {
    await repository.update({ id: thread.id }, update);
    Object.assign(thread, update);
  }
  if (update.workItemAliasKey && thread.workItemKey) {
    await adoptItemsKeyedByAlias(
      repository,
      thread.userId,
      update.workItemAliasKey,
      thread.workItemKey,
    );
  }
  if (thread.workItemKey) {
    await releaseUserPins(repository, thread.userId, thread.workItemKey);
    await carryOpenGithubMention(repository, thread, thread.workItemKey);
  }
  return thread.workItemKey;
}

/**
 * {@link assignWorkItemToThread} for ingest: tagging is an enhancement, so a
 * failure is logged and never blocks saving the email.
 */
export async function tagThreadWorkItemSafely(
  repository: Repository<EmailThread>,
  thread: WorkItemThreadFields,
  email: TaggedEmail,
): Promise<void> {
  try {
    await assignWorkItemToThread(repository, thread, email);
  } catch (error) {
    logger.warn(
      `Work-item tagging failed for thread ${thread.id}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function loadOpenGroup(
  repository: Repository<EmailThread>,
  userId: string,
  workItemKey: string,
): Promise<WorkItemThreadState[]> {
  const rows = await repository
    .createQueryBuilder("thread")
    .select("thread.id", "id")
    .addSelect("thread.categoryId", "categoryId")
    .addSelect("thread.categorySource", "categorySource")
    .addSelect(
      `COALESCE((SELECT MAX(email."receivedAt") FROM "emails" email WHERE email."emailThreadId" = thread.id), thread."updatedAt")`,
      "lastReceivedAt",
    )
    .where("thread.userId = :userId", { userId })
    .andWhere("thread.workItemKey = :workItemKey", { workItemKey })
    .andWhere("thread.isArchived = false")
    .getRawMany<WorkItemGroupRow>();
  return rows.map((row) => ({
    ...row,
    lastReceivedAt: new Date(row.lastReceivedAt),
  }));
}

/**
 * Files every open thread of a work item under the item's anchor category
 * (see {@link chooseWorkItemAnchor}). Goes through the precedence guard, so a
 * thread the user or a category rule placed is never moved. Returns how many
 * threads moved.
 */
export async function alignWorkItemCategory(
  repository: Repository<EmailThread>,
  threadId: string,
): Promise<number> {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return 0;
  }
  const thread = await repository.findOne({
    where: { id: threadId },
    select: { id: true, userId: true, workItemKey: true },
  });
  if (!thread?.workItemKey) {
    return 0;
  }
  const group = await loadOpenGroup(
    repository,
    thread.userId,
    thread.workItemKey,
  );
  const anchor = chooseWorkItemAnchor(group);
  if (!anchor) {
    return 0;
  }
  const siblingIds = group
    .filter((member) => member.categoryId !== anchor.categoryId)
    .map((member) => member.id);
  if (siblingIds.length === 0) {
    return 0;
  }
  return updateThreadCategoryWithPrecedence(repository, {
    where: { userId: thread.userId },
    whereIdIn: siblingIds,
    source: WORK_ITEM_CATEGORY_SOURCE,
    set: {
      categoryId: anchor.categoryId,
      categorySource: WORK_ITEM_CATEGORY_SOURCE,
      categoryDecisionProvider: null,
      categoryExplanation: WORK_ITEM_ALIGNED_EXPLANATION,
      protoCategoryId: null,
    },
  });
}

/**
 * {@link alignWorkItemCategory} for call sites that just wrote a category:
 * alignment is a follow-up, so a failure is logged and never fails the write.
 */
export async function alignWorkItemCategoryAfterWrite(
  repository: Repository<EmailThread>,
  threadId: string,
): Promise<void> {
  try {
    const moved = await alignWorkItemCategory(repository, threadId);
    if (moved > 0) {
      logger.log(
        `Aligned ${moved} thread(s) to the work item of thread ${threadId}`,
      );
    }
  } catch (error) {
    logger.error(
      `Work-item category alignment failed for thread ${threadId}`,
      error instanceof Error ? error.stack : String(error),
    );
  }
}
