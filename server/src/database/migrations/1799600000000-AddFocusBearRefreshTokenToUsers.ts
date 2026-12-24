import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

const TABLE = "users";
const REFRESH_TOKEN_COLUMN = "focusBearRefreshToken";

/**
 * Focus Bear is now connected by signing in (OAuth), not by pasting an access token. This adds
 * the refresh token column. `focusBearApiToken` (the pasted token) is no longer read but stays
 * for now: the previous release still selects it while this migration runs, so dropping it here
 * would break that release mid-deploy. Drop it in a later migration, once this code is live.
 */
export class AddFocusBearRefreshTokenToUsers1799600000000 implements MigrationInterface {
  name = "AddFocusBearRefreshTokenToUsers1799600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const usersTable = await queryRunner.getTable(TABLE);
    if (!usersTable?.findColumnByName(REFRESH_TOKEN_COLUMN)) {
      await queryRunner.addColumn(
        TABLE,
        new TableColumn({
          name: REFRESH_TOKEN_COLUMN,
          type: "text",
          isNullable: true,
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const usersTable = await queryRunner.getTable(TABLE);
    if (usersTable?.findColumnByName(REFRESH_TOKEN_COLUMN)) {
      await queryRunner.dropColumn(TABLE, REFRESH_TOKEN_COLUMN);
    }
  }
}
