import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `auto_archive_proposals.senderNames` — the display names of the mail a
 * proposed rule matches (encrypted JSON), so the user can narrow a rule for a
 * shared address to one sender name. Nullable: existing proposals keep working
 * and get their names on the next mining run. Workflow conditions need no
 * migration — they are jsonb, and a missing `fromNamePatterns` means "any name".
 */
export class AddSenderNamesToAutoArchiveProposals1799412000000 implements MigrationInterface {
  name = "AddSenderNamesToAutoArchiveProposals1799412000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auto_archive_proposals" ADD "senderNames" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auto_archive_proposals" DROP COLUMN "senderNames"`,
    );
  }
}
