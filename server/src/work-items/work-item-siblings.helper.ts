import { Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { WORK_ITEM_GROUPING } from "./work-item.constants";

/**
 * The inbox shows one row per work item, standing for every open thread of
 * the item. These helpers widen an action on that row (archive, mark read,
 * open) from the row's own thread to the whole item.
 */

/** The work items the given emails' threads belong to. */
const ITEMS_OF_EMAILS_SQL = `SELECT DISTINCT given_thread."workItemKey"
       FROM emails given
       JOIN email_threads given_thread ON given_thread.id = given."emailThreadId"
      WHERE given."userId" = $1
        AND given.id = ANY($2)
        AND given_thread."workItemKey" IS NOT NULL`;

/**
 * Emails in the OTHER open threads of the given emails' work items (and in
 * their own threads), excluding the given emails. Empty when grouping is off
 * or none of the emails is a tool notification.
 */
export async function findWorkItemSiblingEmailIds(
  emailRepository: Repository<Email>,
  userId: string,
  emailIds: string[],
  options: { unreadOnly?: boolean } = {},
): Promise<string[]> {
  if (!WORK_ITEM_GROUPING.enabled() || emailIds.length === 0) {
    return [];
  }
  const unreadFilter = options.unreadOnly ? `AND email."isRead" = false` : "";
  const rows: { id: string }[] = await emailRepository.query(
    `SELECT email.id
       FROM emails email
       JOIN email_threads thread ON thread.id = email."emailThreadId"
      WHERE thread."userId" = $1
        AND email."userId" = $1
        AND thread."isArchived" = false
        AND thread."workItemKey" IN (${ITEMS_OF_EMAILS_SQL})
        AND email.id <> ALL($2)
        ${unreadFilter}`,
    [userId, emailIds],
  );
  return rows.map((row) => row.id);
}

/**
 * Provider thread ids of every thread of the email's work item, archived ones
 * included, so opening the item shows its whole history. Just the email's own
 * thread when it is not a tool notification (or grouping is off).
 */
export async function findWorkItemProviderThreadIds(
  emailRepository: Repository<Email>,
  userId: string,
  email: { id: string; threadId: string },
): Promise<string[]> {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return [email.threadId];
  }
  const rows: { threadId: string }[] = await emailRepository.query(
    `SELECT DISTINCT thread."threadId" AS "threadId"
       FROM email_threads thread
      WHERE thread."userId" = $1
        AND thread."workItemKey" IN (${ITEMS_OF_EMAILS_SQL})`,
    [userId, [email.id]],
  );
  const threadIds = rows.map((row) => row.threadId);
  return threadIds.length > 0 ? threadIds : [email.threadId];
}
