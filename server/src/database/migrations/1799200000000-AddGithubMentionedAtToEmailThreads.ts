import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Migration: Add `githubMentionedAt` to `email_threads`.
 *
 * Set when a GitHub notification in the thread mentions the user's own GitHub
 * account (someone else's comment, not the user's or an AI agent's). While it
 * is set the thread's priority is held in the urgent band and the inbox row
 * shows a "Mentioned on GitHub" badge; archiving the thread clears it.
 *
 * Nullable with no backfill: existing threads start NULL and pick the flag up
 * on their next GitHub notification. Adding a nullable column is a
 * metadata-only change on Postgres (no table rewrite).
 */
export class AddGithubMentionedAtToEmailThreads1799200000000
  implements MigrationInterface
{
  name = "AddGithubMentionedAtToEmailThreads1799200000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_threads" ADD COLUMN IF NOT EXISTS "githubMentionedAt" TIMESTAMP`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_threads" DROP COLUMN IF EXISTS "githubMentionedAt"`,
    );
  }
}
