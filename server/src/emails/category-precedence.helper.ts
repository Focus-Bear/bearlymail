import { Repository } from "typeorm";
import { QueryDeepPartialEntity } from "typeorm/query-builder/QueryPartialEntity";

import { EmailThread } from "../database/entities/email-thread.entity";
import { WORK_ITEM_STICKY_CATEGORY } from "../work-items/work-item.constants";
import type { CategoryDecisionTrace } from "./category-decision-trace.types";

/**
 * Who is writing the category. Every writer of `EmailThread.categoryId` must
 * declare itself so the precedence guard can decide whether the write is
 * allowed to replace what a previous writer decided.
 */
export type CategoryWriterSource =
  "user" | "rule" | "local" | "priority" | "work_item" | "proto";

/**
 * The authoritative, user-set category source. It is top-ranked in the
 * precedence guard and represents a deliberate manual choice (including a
 * deliberate move to "Other"), so automation must never overwrite or re-derive
 * it.
 */
export const USER_CATEGORY_SOURCE = "user";

/** `categorySource` written by the local model (priority applied without an LLM). */
export const LOCAL_CATEGORY_SOURCE = "local";

/** `categorySource` written when a deterministic category rule supplied the category. */
export const RULE_CATEGORY_SOURCE = "rule";

/** `categorySource` written by the LLM priority pipeline. */
export const PRIORITY_CATEGORY_SOURCE = "priority";

/** Legacy `categorySource` from the removed summary categoriser (#2549); still AI-decided. */
export const SUMMARY_CATEGORY_SOURCE = "summary";

/**
 * Precedence of `categorySource` values. A writer may only overwrite a stored
 * source of EQUAL or LOWER rank (a null stored source is always writable).
 *
 * - `user` — manual override; nothing automated may move it.
 * - `rule` — deterministic category rule; only the user or another rule pass
 *   may move it (the refine pipeline re-consults rules first on every run, so
 *   a still-matching rule keeps winning; the LLM alone can no longer drift it).
 * - `local` / `priority` — automated per-run decisions (local model / LLM).
 *   Equal rank: each fresh refine run may replace the previous automated pick,
 *   whichever engine produced it.
 * - `work_item` — a thread aligned to the rest of its work item (see
 *   work-items/). Same rank as the automated picks: alignment may replace
 *   them, and the next refine run of that thread may replace it in turn
 *   (alignment then re-runs and settles the item on one anchor again). With
 *   sticky work-item categories on, it ranks just below `user` instead: an
 *   item's category outranks a rule that keys on one event ("Merged"), so a
 *   PR joining its issue is filed with the issue (see `workItemRank`).
 * - `summary` — legacy value from the removed summary categoriser (#2549);
 *   any current writer may replace it.
 * - `proto` — proto-category promotion bulk reassign. Lowest: it may only fill
 *   threads that carry no decision at all (stored source stays null so the
 *   thread remains freely recategorisable).
 */
const CATEGORY_SOURCE_RANK: Record<string, number> = {
  user: 50,
  rule: 40,
  local: 20,
  priority: 20,
  work_item: 20,
  summary: 10,
  proto: 1,
};

const WORK_ITEM_SOURCE = "work_item";
/** Above `rule`, below `user` — see the `work_item` note above. */
const STICKY_WORK_ITEM_RANK = 45;

function workItemRank(): number {
  return WORK_ITEM_STICKY_CATEGORY.enabled()
    ? STICKY_WORK_ITEM_RANK
    : CATEGORY_SOURCE_RANK[WORK_ITEM_SOURCE];
}

export function categorySourceRank(source: string | null | undefined): number {
  if (!source) return 0;
  if (source === WORK_ITEM_SOURCE) return workItemRank();
  return CATEGORY_SOURCE_RANK[source] ?? 0;
}

/**
 * The stored `categorySource` values a writer may overwrite (null is always
 * overwritable and is handled separately in the SQL guard).
 */
export function overridableCategorySources(
  source: CategoryWriterSource,
): string[] {
  const rank = categorySourceRank(source);
  return Object.keys(CATEGORY_SOURCE_RANK).filter(
    (value) => categorySourceRank(value) <= rank,
  );
}

/**
 * With sticky work-item categories, a work-item thread that already has a
 * category keeps it against a decision made from one of its later emails:
 * the item was filed when it started, and a "Merged", "QA passed" or bot
 * comment email is an update on it, not a reason to refile it. Threads with
 * no category yet, mail that is not a tool notification, and writes not
 * decided from an email (a user's retroactive rule, a proto promotion) are
 * unaffected.
 */
const WORK_ITEM_KEEPS_CATEGORY_SQL =
  '("workItemKey" IS NULL OR "categoryId" IS NULL)';

/**
 * Refuses a decision computed from an email when the thread holds a NEWER
 * email. The pipeline decides a thread's category from one email; when an
 * older one is reprocessed out of order (a batch holding two emails of one
 * thread, a reclassify fan-out over every email in a thread, a retry), its
 * verdict used to overwrite — or, as a rule, out-rank — the verdict for the
 * newest message. Real case: a "Closed as completed" GitHub notification was
 * re-run after a later "QA Status: Pass" comment and refiled the thread under
 * a status-update rule the QA comment never matched. The analysed email itself
 * is excluded so a sub-millisecond receivedAt can never make it block itself.
 * TypeORM emits Postgres UPDATEs without an alias, so the outer row is
 * `"email_threads"`.
 */
const NO_NEWER_EMAIL_IN_THREAD_SQL = `NOT EXISTS (
  SELECT 1 FROM "emails" "newerEmail"
  WHERE "newerEmail"."emailThreadId" = "email_threads"."id"
    AND "newerEmail"."id" <> :analyzedEmailId
    AND "newerEmail"."receivedAt" > :analyzedEmailReceivedAt
)`;

/**
 * The email a category write was decided from, when the write records one.
 * `receivedAt` comes back as a Date, not the trace's ISO string: `emails.receivedAt`
 * is a timestamp without time zone written from a Date in the server's local zone,
 * and Postgres drops the "Z" from a string, so on a server not running in UTC an
 * ISO string would be compared hours off. A Date is sent in the same local zone
 * the column was written in.
 */
function analyzedEmailOf(
  set: QueryDeepPartialEntity<EmailThread>,
): { emailId: string; receivedAt: Date } | null {
  const trace = set.categoryDecisionTrace as
    Partial<CategoryDecisionTrace> | null | undefined;
  const analyzedEmail = trace?.analyzedEmail;
  if (!analyzedEmail?.emailId || !analyzedEmail.receivedAt) {
    return null;
  }
  const receivedAt = new Date(analyzedEmail.receivedAt);
  if (Number.isNaN(receivedAt.getTime())) {
    return null;
  }
  return { emailId: analyzedEmail.emailId, receivedAt };
}

/**
 * Applies category columns to threads WITH the precedence guard: the UPDATE
 * only touches rows whose current `categorySource` is null or outranked by
 * `source`. This is the single choke-point every automated category writer
 * must go through (the user override writes directly — the user always wins).
 *
 * `where` is an equality filter (e.g. `{ id }` for one thread or
 * `{ protoCategoryId }` for a promotion's bulk reassign); `whereIdIn` targets
 * an explicit thread-id list (e.g. a rule's retroactive application). Returns
 * the number of rows actually updated so callers can log blocked writes.
 *
 * A write whose `categoryDecisionTrace` names the email it was decided from is
 * also refused when the thread has a newer email (see
 * NO_NEWER_EMAIL_IN_THREAD_SQL): only the newest message may set the category.
 */
export async function updateThreadCategoryWithPrecedence(
  repository: Repository<EmailThread>,
  options: {
    where?: Partial<Record<keyof EmailThread, string>>;
    whereIdIn?: string[];
    source: CategoryWriterSource;
    set: QueryDeepPartialEntity<EmailThread>;
  },
): Promise<number> {
  const { where = {}, whereIdIn, source, set } = options;
  // An explicitly-provided empty id list means "update nothing" — skipping the
  // IN clause instead would widen the update to everything matching `where`.
  if (whereIdIn !== undefined && whereIdIn.length === 0) {
    return 0;
  }
  // An empty filter would make the precedence guard the ONLY condition —
  // an accidental near-table-wide update. Refuse loudly instead.
  if (Object.keys(where).length === 0 && !whereIdIn?.length) {
    throw new Error(
      "updateThreadCategoryWithPrecedence: 'where' criteria cannot be empty",
    );
  }
  const builder = repository.createQueryBuilder().update(EmailThread).set(set);

  for (const [column, value] of Object.entries(where)) {
    builder.andWhere(`"${column}" = :where_${column}`, {
      [`where_${column}`]: value,
    });
  }
  if (whereIdIn?.length) {
    builder.andWhere('"id" IN (:...whereIdIn)', { whereIdIn });
  }

  builder.andWhere(
    '("categorySource" IS NULL OR "categorySource" IN (:...overridableSources))',
    { overridableSources: overridableCategorySources(source) },
  );

  const analyzedEmail = analyzedEmailOf(set);
  if (analyzedEmail) {
    builder.andWhere(NO_NEWER_EMAIL_IN_THREAD_SQL, {
      analyzedEmailId: analyzedEmail.emailId,
      analyzedEmailReceivedAt: analyzedEmail.receivedAt,
    });
    if (
      source !== USER_CATEGORY_SOURCE &&
      WORK_ITEM_STICKY_CATEGORY.enabled()
    ) {
      builder.andWhere(WORK_ITEM_KEEPS_CATEGORY_SQL);
    }
  }

  const result = await builder.execute();
  return result.affected ?? 0;
}
