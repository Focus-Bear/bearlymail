import { Logger } from "@nestjs/common";
import { In, Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { updateThreadCategoryWithPrecedence } from "../emails/category-precedence.helper";
import {
  WORK_ITEM_ALIGNED_EXPLANATION,
  WORK_ITEM_CATEGORY_SOURCE,
  WORK_ITEM_GROUPING,
  WORK_ITEM_STICKY_CATEGORY,
} from "./work-item.constants";
import type { WorkItemEmail, WorkItemRef } from "./work-item.types";
import {
  chooseWorkItemAnchor,
  WorkItemThreadState,
} from "./work-item-anchor.helper";
import { extractWorkItem, fingerprintWorkItemKey } from "./work-item-extractor";

const logger = new Logger("WorkItemThread");

type WorkItemThreadFields = Pick<
  EmailThread,
  "id" | "userId" | "workItemKey" | "workItemNeedsYouAt"
> &
  Partial<Pick<EmailThread, "workItemAliasKey">>;

/** The saved email being tagged; `id` lets its event be recorded. */
type TaggedEmail = WorkItemEmail & { receivedAt: Date; id?: string };

interface WorkItemGroupRow {
  id: string;
  categoryId: string | null;
  categorySource: string | null;
  workItemNeedsYouAt: Date | null;
  firstReceivedAt: Date;
  lastReceivedAt: Date;
}

/**
 * An already-known item this notification belongs to: one it says it closes
 * or is for (a PR's "Fixes #12" joins issue #12), else one that answers to
 * its own key as an alias (a PR run email, keyed by the PR's title, finds the
 * PR whose notifications carry that title).
 */
async function findKnownItemKey(
  repository: Repository<EmailThread>,
  userId: string,
  ref: WorkItemRef,
): Promise<string | null> {
  if (ref.relatedKeys.length > 0) {
    const related = await repository.findOne({
      where: {
        userId,
        workItemKey: In(ref.relatedKeys.map(fingerprintWorkItemKey)),
      },
      select: { id: true, workItemKey: true },
    });
    if (related?.workItemKey) {
      return related.workItemKey;
    }
  }
  const aliased = await repository.findOne({
    where: { userId, workItemAliasKey: fingerprintWorkItemKey(ref.key) },
    select: { id: true, workItemKey: true },
  });
  return aliased?.workItemKey ?? null;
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

function isNewer(candidate: Date, current: Date | null): boolean {
  return !current || candidate.getTime() > current.getTime();
}

/**
 * Tags a thread with the work item its newest email is about. The key is set
 * once — the first notification decides which item a thread belongs to, so a
 * later comment that mentions another issue cannot move it. Returns the
 * thread's key (null when the email is not a recognised tool notification).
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
  if (ref.needsYou && isNewer(email.receivedAt, thread.workItemNeedsYouAt)) {
    update.workItemNeedsYouAt = email.receivedAt;
  }
  if (Object.keys(update).length > 0) {
    await repository.update({ id: thread.id }, update);
    Object.assign(thread, update);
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
    .addSelect("thread.workItemNeedsYouAt", "workItemNeedsYouAt")
    .addSelect(
      `COALESCE((SELECT MIN(email."receivedAt") FROM "emails" email WHERE email."emailThreadId" = thread.id), thread."createdAt")`,
      "firstReceivedAt",
    )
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
    workItemNeedsYouAt: row.workItemNeedsYouAt
      ? new Date(row.workItemNeedsYouAt)
      : null,
    firstReceivedAt: new Date(row.firstReceivedAt),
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
  const anchor = chooseWorkItemAnchor(group, {
    sticky: WORK_ITEM_STICKY_CATEGORY.enabled(),
  });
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
