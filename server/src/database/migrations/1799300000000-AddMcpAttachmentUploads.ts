import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * `mcp_attachment_uploads`: short-lived slots an MCP client uploads a file to
 * before attaching it to a draft (create_attachment_upload). `filename` and
 * `content` are encrypted; `secretHash` is the SHA-256 of the one-time upload
 * secret. Rows go with the user and are deleted once used or expired.
 */
export class AddMcpAttachmentUploads1799300000000
  implements MigrationInterface
{
  name = "AddMcpAttachmentUploads1799300000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "mcp_attachment_uploads" (
        "id"         uuid                   NOT NULL DEFAULT uuid_generate_v4(),
        "userId"     uuid                   NOT NULL,
        "secretHash" character varying(64)  NOT NULL,
        "filename"   text                   NOT NULL,
        "mimeType"   character varying(255) NOT NULL,
        "content"    text                   NULL,
        "sizeBytes"  integer                NULL,
        "expiresAt"  TIMESTAMP              NOT NULL,
        "createdAt"  TIMESTAMP              NOT NULL DEFAULT now(),
        CONSTRAINT "PK_mcp_attachment_uploads" PRIMARY KEY ("id"),
        CONSTRAINT "FK_mcp_attachment_uploads_user"
          FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_attachment_uploads_userId" ON "mcp_attachment_uploads" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_mcp_attachment_uploads_expiresAt" ON "mcp_attachment_uploads" ("expiresAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "mcp_attachment_uploads"`);
  }
}
