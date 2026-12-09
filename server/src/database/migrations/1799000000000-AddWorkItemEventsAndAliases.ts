import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Rolling work-item summaries and PR run grouping (server/src/work-items).
 *
 * - `emails.workItemEvent`: what each notification reported (opened, comment,
 *   CI failed, merged …) in a tool-independent vocabulary. A short enum value,
 *   no message content, so it is stored in the clear.
 * - `email_threads.workItemAliasKey`: HMAC fingerprint of another name the
 *   thread's item goes by — a GitHub PR's title, which its Actions run emails
 *   carry instead of its number — so those emails can find and join the PR.
 *
 * - drops `email_threads.workItemNeedsYouAt`: an item now lives in the
 *   category of its newest notification, so "the newest request for you" no
 *   longer anchors it.
 *
 * Both new columns start NULL: existing emails summarise as "other" and
 * existing threads pick up an alias with their next notification, so nothing
 * is backfilled.
 */
export class AddWorkItemEventsAndAliases1799000000000 implements MigrationInterface {
  name = "AddWorkItemEventsAndAliases1799000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "workItemEvent" character varying(32)`,
    );
    await queryRunner.query(
      `ALTER TABLE "email_threads" ADD COLUMN IF NOT EXISTS "workItemAliasKey" character varying(64)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_email_threads_userId_workItemAliasKey"
       ON "email_threads" ("userId", "workItemAliasKey")
       WHERE "workItemAliasKey" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "email_threads" DROP COLUMN IF EXISTS "workItemNeedsYouAt"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_threads" ADD COLUMN IF NOT EXISTS "workItemNeedsYouAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_email_threads_userId_workItemAliasKey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "email_threads" DROP COLUMN IF EXISTS "workItemAliasKey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "emails" DROP COLUMN IF EXISTS "workItemEvent"`,
    );
  }
}
