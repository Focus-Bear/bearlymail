import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Lets a user turn off their public booking page (/book/:userId). Existing
 * users keep it on, so links they have already shared keep working.
 */
export class AddBookingPageEnabledToSchedulingPreferences1798500000000 implements MigrationInterface {
  name = "AddBookingPageEnabledToSchedulingPreferences1798500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "scheduling_preferences" ADD COLUMN IF NOT EXISTS "bookingPageEnabled" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `COMMENT ON COLUMN "scheduling_preferences"."bookingPageEnabled" IS 'false = the public booking page is off: its slots, new bookings and rescheduling are refused. Cancelling an existing booking still works.'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "scheduling_preferences" DROP COLUMN IF EXISTS "bookingPageEnabled"`,
    );
  }
}
