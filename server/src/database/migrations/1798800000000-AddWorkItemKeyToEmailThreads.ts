import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Work-item grouping for tool notifications (GitHub, Jira, Linear, ClickUp).
 *
 * - `workItemKey`: HMAC fingerprint of the PR/issue/ticket/task a thread's
 *   notifications are about. Threads sharing it are one item.
 * - `workItemNeedsYouAt`: newest notification in the thread addressed to the
 *   user (review request, assignment, mention); anchors the item's category.
 *
 * Both start NULL: existing threads join an item when their next notification
 * arrives, so no backfill has to decrypt historical mail.
 */
export class AddWorkItemKeyToEmailThreads1798800000000 implements MigrationInterface {
  name = "AddWorkItemKeyToEmailThreads1798800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "email_threads"
        ADD COLUMN IF NOT EXISTS "workItemKey" character varying(64),
        ADD COLUMN IF NOT EXISTS "workItemNeedsYouAt" TIMESTAMP WITH TIME ZONE
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_email_threads_userId_workItemKey"
       ON "email_threads" ("userId", "workItemKey")
       WHERE "workItemKey" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_email_threads_userId_workItemKey"`,
    );
    await queryRunner.query(`
      ALTER TABLE "email_threads"
        DROP COLUMN IF EXISTS "workItemNeedsYouAt",
        DROP COLUMN IF EXISTS "workItemKey"
    `);
  }
}
