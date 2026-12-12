import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Q&A-based reply drafts and dismissed Q&A suggestions.
 *
 * - `reply_drafts.reason`: why BearlyMail prepared a draft (which Q&A it came
 *   from and how sure the match was), shown with the "Reply draft ready"
 *   badge. Encrypted JSON; NULL for drafts the user or an assistant wrote.
 * - `dismissed_qas`: one row per Q&A suggestion the user dismissed, holding
 *   its encrypted question so learning does not suggest it again. Rows go with
 *   the user.
 */
export class AddFaqDraftsAndDismissedQas1799100000000
  implements MigrationInterface
{
  name = "AddFaqDraftsAndDismissedQas1799100000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "reply_drafts" ADD COLUMN IF NOT EXISTS "reason" text NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dismissed_qas" (
        "id"        uuid      NOT NULL DEFAULT uuid_generate_v4(),
        "userId"    uuid      NOT NULL,
        "question"  text      NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dismissed_qas" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dismissed_qas_user"
          FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_dismissed_qas_userId" ON "dismissed_qas" ("userId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "dismissed_qas"`);
    await queryRunner.query(
      `ALTER TABLE "reply_drafts" DROP COLUMN IF EXISTS "reason"`,
    );
  }
}
