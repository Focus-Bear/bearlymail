import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A forward can be scheduled with no note of its own. The body column is
 * encrypted, and the encrypting transformer stores an empty string as NULL, so
 * the NOT NULL constraint rejected those forwards.
 */
export class AllowEmptyScheduledEmailBody1798900000000
  implements MigrationInterface
{
  name = "AllowEmptyScheduledEmailBody1798900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "scheduled_emails" ALTER COLUMN "body" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "scheduled_emails" SET "body" = '' WHERE "body" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "scheduled_emails" ALTER COLUMN "body" SET NOT NULL`,
    );
  }
}
