import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { makeEncryptedColumnTransformer } from "../../encryption/encryption.helper";
import { User } from "./user.entity";

/**
 * A slot an MCP client reserved (create_attachment_upload) to hand BearlyMail
 * a file for a draft. The client PUTs the bytes with the slot's one-time
 * secret, then names the slot in create_draft/update_draft, which copies the
 * file onto the draft and deletes the row. Rows that are never used expire.
 */
@Entity("mcp_attachment_uploads")
@Index("IDX_mcp_attachment_uploads_userId", ["userId"])
@Index("IDX_mcp_attachment_uploads_expiresAt", ["expiresAt"])
export class McpAttachmentUpload {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid" })
  userId: string;

  /** Hex SHA-256 of the upload secret; the secret itself is never stored. */
  @Column({ type: "varchar", length: 64 })
  secretHash: string;

  @Column("text", {
    transformer: makeEncryptedColumnTransformer(
      "mcp_attachment_uploads.filename",
    ),
  })
  filename: string;

  @Column({ type: "varchar", length: 255 })
  mimeType: string;

  /** The file's bytes as base64, as drafts store them. Null until uploaded. */
  @Column("text", {
    nullable: true,
    transformer: makeEncryptedColumnTransformer(
      "mcp_attachment_uploads.content",
    ),
  })
  content: string | null;

  /** Decoded size; null until uploaded, which is what marks a slot as empty. */
  @Column({ type: "int", nullable: true })
  sizeBytes: number | null;

  @Column({ type: "timestamp" })
  expiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: User;
}
