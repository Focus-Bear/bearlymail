import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Records when a full analysis last gave a phishing verdict, so "no warning"
 * can be told apart from "never checked". Emails summarised before the
 * verdict was stored on every path have no reliable verdict, so existing rows
 * stay NULL ("not checked yet") until they are analysed again.
 */
export class AddPhishingCheckedAtToEmails1798600000000 implements MigrationInterface {
  name = "AddPhishingCheckedAtToEmails1798600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "phishingCheckedAt" TIMESTAMP WITH TIME ZONE NULL`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "emails"."phishingCheckedAt" IS 'When a full analysis last gave a phishing verdict for this email (phishingConfidence NULL then means none found). NULL means it was never checked.'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "emails" DROP COLUMN IF EXISTS "phishingCheckedAt"`,
    );
  }
}
