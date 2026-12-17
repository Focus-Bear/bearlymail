import { ConflictException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { timingSafeEqual } from "crypto";
import { In, IsNull, LessThan, MoreThan, Repository } from "typeorm";

import { MCP_ATTACHMENT_UPLOADS } from "../constants/mcp-server.constants";
import { QueuedAttachment } from "../database/entities/email-send-attempt.entity";
import { McpAttachmentUpload } from "../database/entities/mcp-attachment-upload.entity";
import {
  generateTokenSecret,
  hashTokenSecret,
} from "../personal-access-tokens/token-secrets";
import { resolveBackendBaseUrl } from "../utils/backend-base-url.util";
import {
  assertAttachmentsWithinSizeLimit,
  DraftAttachmentArg,
  isUploadedAttachmentRef,
  parseAttachmentFilename,
  parseAttachmentMimeType,
} from "./mcp-draft-args";
import { McpToolInputError, ToolArgs } from "./mcp-tool-args";

const UPLOAD_METHOD = "PUT";

/**
 * The columns the upload guard reads: none of the encrypted ones, because the
 * guard runs before the owner's encryption key is in scope.
 */
const SLOT_AUTH_COLUMNS = { id: true, userId: true, secretHash: true } as const;

export type AttachmentUploadSlot = Pick<
  McpAttachmentUpload,
  keyof typeof SLOT_AUTH_COLUMNS
>;

function uploadUrl(uploadId: string): string {
  return `${resolveBackendBaseUrl()}/${MCP_ATTACHMENT_UPLOADS.ROUTE}/${uploadId}`;
}

function uploadInstructions(url: string, secret: string): string {
  return (
    `Send the file's raw bytes with one HTTP ${UPLOAD_METHOD}, for example: ` +
    `curl -sS -X ${UPLOAD_METHOD} --data-binary @/path/to/file -H "Authorization: Bearer ${secret}" -H "Content-Type: application/octet-stream" "${url}" ` +
    "Then pass { attachmentId } in the `attachments` of create_draft or update_draft."
  );
}

function hashesMatch(expectedHex: string, actualHex: string): boolean {
  const expected = Buffer.from(expectedHex, "hex");
  const actual = Buffer.from(actualHex, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Upload slots for draft attachments. A model can't practically type a file's
 * base64 into a tool call, so it reserves a slot here, PUTs the bytes to the
 * slot's URL with a one-time secret, and names the slot in create_draft or
 * update_draft. A slot holds one file, is tied to the user who reserved it, and
 * is deleted once its file is on a draft or it expires.
 */
@Injectable()
export class McpAttachmentUploadsService {
  constructor(
    @InjectRepository(McpAttachmentUpload)
    private readonly uploads: Repository<McpAttachmentUpload>,
  ) {}

  async createUpload(userId: string, args: ToolArgs) {
    const filename = parseAttachmentFilename(args.filename, "filename");
    const mimeType = parseAttachmentMimeType(args.mimeType, "mimeType");
    const now = new Date();
    await this.uploads.delete({ expiresAt: LessThan(now) });
    await this.assertBelowPendingLimit(userId);

    const secret = generateTokenSecret(MCP_ATTACHMENT_UPLOADS.SECRET_PREFIX);
    const expiresAt = new Date(now.getTime() + MCP_ATTACHMENT_UPLOADS.TTL_MS);
    const slot = await this.uploads.save(
      this.uploads.create({
        userId,
        secretHash: hashTokenSecret(secret),
        filename,
        mimeType,
        content: null,
        sizeBytes: null,
        expiresAt,
      }),
    );
    const url = uploadUrl(slot.id);
    return {
      attachmentId: slot.id,
      uploadUrl: url,
      uploadSecret: secret,
      method: UPLOAD_METHOD,
      maxBytes: MCP_ATTACHMENT_UPLOADS.MAX_BYTES,
      expiresAt,
      instructions: uploadInstructions(url, secret),
    };
  }

  /** The unexpired slot this secret opens, or null. Never reads file content. */
  async findSlotBySecret(
    uploadId: string,
    secret: string,
  ): Promise<AttachmentUploadSlot | null> {
    const slot = await this.uploads.findOne({
      where: { id: uploadId, expiresAt: MoreThan(new Date()) },
      select: SLOT_AUTH_COLUMNS,
    });
    if (!slot || !hashesMatch(slot.secretHash, hashTokenSecret(secret))) {
      return null;
    }
    return slot;
  }

  /** Stores the uploaded file. A slot takes one file, once. */
  async storeContent(uploadId: string, bytes: Buffer): Promise<number> {
    const result = await this.uploads.update(
      { id: uploadId, sizeBytes: IsNull() },
      { content: bytes.toString("base64"), sizeBytes: bytes.byteLength },
    );
    if (!result.affected) {
      throw new ConflictException("This upload already has its file");
    }
    return bytes.byteLength;
  }

  /**
   * Swaps each uploaded-file reference for the file itself, keeping the
   * caller's order, and checks the draft's total size now that all are known.
   */
  async resolveAttachments(
    userId: string,
    attachments: DraftAttachmentArg[],
  ): Promise<QueuedAttachment[]> {
    const uploadIds = attachments
      .filter(isUploadedAttachmentRef)
      .map((ref) => ref.uploadId);
    const slots = await this.findUserSlots(userId, uploadIds);
    const resolved = attachments.map((attachment) =>
      isUploadedAttachmentRef(attachment)
        ? this.uploadedFile(slots.get(attachment.uploadId), attachment.uploadId)
        : attachment,
    );
    assertAttachmentsWithinSizeLimit(resolved);
    return resolved;
  }

  /** Drops slots whose files are now saved on a draft. */
  async discardUsed(
    userId: string,
    attachments: DraftAttachmentArg[],
  ): Promise<void> {
    const uploadIds = attachments
      .filter(isUploadedAttachmentRef)
      .map((ref) => ref.uploadId);
    if (uploadIds.length === 0) return;
    await this.uploads.delete({ userId, id: In(uploadIds) });
  }

  private async assertBelowPendingLimit(userId: string): Promise<void> {
    const pending = await this.uploads.count({ where: { userId } });
    if (pending >= MCP_ATTACHMENT_UPLOADS.MAX_PENDING_PER_USER) {
      throw new McpToolInputError(
        `There are already ${pending} attachment uploads waiting to be used. Attach them to a draft, or wait ${MCP_ATTACHMENT_UPLOADS.TTL_MINUTES} minutes for them to expire.`,
      );
    }
  }

  private async findUserSlots(
    userId: string,
    uploadIds: string[],
  ): Promise<Map<string, McpAttachmentUpload>> {
    if (uploadIds.length === 0) return new Map();
    const slots = await this.uploads.find({
      where: { userId, id: In(uploadIds), expiresAt: MoreThan(new Date()) },
    });
    return new Map(slots.map((slot) => [slot.id, slot]));
  }

  private uploadedFile(
    slot: McpAttachmentUpload | undefined,
    uploadId: string,
  ): QueuedAttachment {
    if (!slot) {
      throw new McpToolInputError(
        `No attachment upload found with attachmentId ${uploadId}. Uploads expire after ${MCP_ATTACHMENT_UPLOADS.TTL_MINUTES} minutes and can be used once; call create_attachment_upload again.`,
      );
    }
    if (slot.content === null) {
      throw new McpToolInputError(
        `Nothing has been uploaded for attachmentId ${uploadId} yet. ${UPLOAD_METHOD} the file to its uploadUrl first.`,
      );
    }
    return {
      filename: slot.filename,
      mimeType: slot.mimeType,
      content: slot.content,
    };
  }
}
