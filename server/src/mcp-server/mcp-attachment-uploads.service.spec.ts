import { ConflictException } from "@nestjs/common";
import { Repository } from "typeorm";

import {
  MCP_ATTACHMENT_UPLOADS,
  MCP_DRAFTS,
} from "../constants/mcp-server.constants";
import { McpAttachmentUpload } from "../database/entities/mcp-attachment-upload.entity";
import { hashTokenSecret } from "../personal-access-tokens/token-secrets";
import { McpAttachmentUploadsService } from "./mcp-attachment-uploads.service";
import { McpToolInputError } from "./mcp-tool-args";

const USER_ID = "user-1";
const UPLOAD_ID = "55555555-5555-4555-8555-555555555555";
const BACKEND = "https://api.example.com";
const PDF_BYTES = Buffer.from("%PDF-1.4 guide");
const PDF_ARGS = { filename: "guide.pdf", mimeType: "application/pdf" };

function uploadedSlot(
  overrides: Partial<McpAttachmentUpload> = {},
): McpAttachmentUpload {
  return {
    id: UPLOAD_ID,
    userId: USER_ID,
    filename: "guide.pdf",
    mimeType: "application/pdf",
    content: PDF_BYTES.toString("base64"),
    sizeBytes: PDF_BYTES.length,
    ...overrides,
  } as McpAttachmentUpload;
}

describe("McpAttachmentUploadsService", () => {
  const originalBackendUrl = process.env.BACKEND_URL;
  let repository: jest.Mocked<
    Pick<
      Repository<McpAttachmentUpload>,
      "create" | "save" | "delete" | "count" | "findOne" | "find" | "update"
    >
  >;
  let service: McpAttachmentUploadsService;

  beforeAll(() => {
    process.env.BACKEND_URL = BACKEND;
  });

  afterAll(() => {
    process.env.BACKEND_URL = originalBackendUrl;
  });

  beforeEach(() => {
    repository = {
      create: jest.fn((row) => row as McpAttachmentUpload),
      save: jest.fn(async (row) => ({ ...row, id: UPLOAD_ID })),
      delete: jest.fn().mockResolvedValue({ affected: 0 }),
      count: jest.fn().mockResolvedValue(0),
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    } as unknown as typeof repository;
    service = new McpAttachmentUploadsService(
      repository as unknown as Repository<McpAttachmentUpload>,
    );
  });

  describe("createUpload", () => {
    it("reserves an empty slot and returns where and how to upload, storing only the secret's hash", async () => {
      const result = await service.createUpload(USER_ID, PDF_ARGS);

      expect(result.attachmentId).toBe(UPLOAD_ID);
      expect(result.uploadUrl).toBe(
        `${BACKEND}/${MCP_ATTACHMENT_UPLOADS.ROUTE}/${UPLOAD_ID}`,
      );
      expect(result.uploadSecret).toMatch(
        new RegExp(`^${MCP_ATTACHMENT_UPLOADS.SECRET_PREFIX}`),
      );
      expect(result.instructions).toContain(result.uploadSecret);
      expect(result.instructions).toContain(result.uploadUrl);

      const saved = repository.save.mock.calls[0][0] as McpAttachmentUpload;
      expect(saved).toMatchObject({
        userId: USER_ID,
        ...PDF_ARGS,
        content: null,
        sizeBytes: null,
        secretHash: hashTokenSecret(result.uploadSecret),
      });
      expect(JSON.stringify(saved)).not.toContain(result.uploadSecret);
      expect(result.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(
        MCP_ATTACHMENT_UPLOADS.TTL_MS,
      );
    });

    it("clears expired slots before counting the user's pending ones", async () => {
      await service.createUpload(USER_ID, PDF_ARGS);
      expect(repository.delete.mock.invocationCallOrder[0]).toBeLessThan(
        repository.count.mock.invocationCallOrder[0],
      );
    });

    it("refuses another slot once the user holds the maximum", async () => {
      repository.count.mockResolvedValue(
        MCP_ATTACHMENT_UPLOADS.MAX_PENDING_PER_USER,
      );
      await expect(service.createUpload(USER_ID, PDF_ARGS)).rejects.toThrow(
        McpToolInputError,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it.each([
      ["a folder in the filename", { ...PDF_ARGS, filename: "../guide.pdf" }],
      ["a malformed MIME type", { ...PDF_ARGS, mimeType: "pdf" }],
      ["a missing filename", { mimeType: "application/pdf" }],
    ])("rejects %s", async (_label, args) => {
      await expect(service.createUpload(USER_ID, args)).rejects.toThrow(
        McpToolInputError,
      );
    });
  });

  describe("findSlotBySecret", () => {
    const secret = `${MCP_ATTACHMENT_UPLOADS.SECRET_PREFIX}right`;
    const slot = {
      id: UPLOAD_ID,
      userId: USER_ID,
      secretHash: hashTokenSecret(secret),
    } as McpAttachmentUpload;

    it("returns the slot for its secret, without reading encrypted columns", async () => {
      repository.findOne.mockResolvedValue(slot);
      await expect(service.findSlotBySecret(UPLOAD_ID, secret)).resolves.toBe(
        slot,
      );
      expect(repository.findOne.mock.calls[0][0].select).toEqual({
        id: true,
        userId: true,
        secretHash: true,
      });
    });

    it("returns null for a wrong secret or a missing/expired slot", async () => {
      repository.findOne.mockResolvedValue(slot);
      await expect(
        service.findSlotBySecret(UPLOAD_ID, "bm_upl_wrong"),
      ).resolves.toBeNull();

      repository.findOne.mockResolvedValue(null);
      await expect(
        service.findSlotBySecret(UPLOAD_ID, secret),
      ).resolves.toBeNull();
    });
  });

  describe("storeContent", () => {
    it("stores the bytes as base64 with their size, only in an empty slot", async () => {
      await expect(service.storeContent(UPLOAD_ID, PDF_BYTES)).resolves.toBe(
        PDF_BYTES.length,
      );
      const [where, changes] = repository.update.mock.calls[0];
      expect(where).toMatchObject({ id: UPLOAD_ID });
      expect(where).toHaveProperty("sizeBytes");
      expect(changes).toEqual({
        content: PDF_BYTES.toString("base64"),
        sizeBytes: PDF_BYTES.length,
      });
    });

    it("refuses a second upload to the same slot", async () => {
      repository.update.mockResolvedValue({ affected: 0 } as never);
      await expect(
        service.storeContent(UPLOAD_ID, PDF_BYTES),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe("resolveAttachments", () => {
    const inline = {
      filename: "note.txt",
      mimeType: "text/plain",
      content: Buffer.from("hello").toString("base64"),
    };

    it("swaps references for the uploaded files, keeping the caller's order", async () => {
      repository.find.mockResolvedValue([uploadedSlot()]);
      await expect(
        service.resolveAttachments(USER_ID, [inline, { uploadId: UPLOAD_ID }]),
      ).resolves.toEqual([
        inline,
        {
          filename: "guide.pdf",
          mimeType: "application/pdf",
          content: PDF_BYTES.toString("base64"),
        },
      ]);
      expect(repository.find.mock.calls[0][0]?.where).toMatchObject({
        userId: USER_ID,
      });
    });

    it("doesn't query when every attachment is inline", async () => {
      await expect(
        service.resolveAttachments(USER_ID, [inline]),
      ).resolves.toEqual([inline]);
      expect(repository.find).not.toHaveBeenCalled();
    });

    it("explains an unknown, expired or someone else's upload", async () => {
      await expect(
        service.resolveAttachments(USER_ID, [{ uploadId: UPLOAD_ID }]),
      ).rejects.toThrow(/No attachment upload found/);
    });

    it("explains a slot nothing was uploaded to yet", async () => {
      repository.find.mockResolvedValue([
        uploadedSlot({ content: null, sizeBytes: null }),
      ]);
      await expect(
        service.resolveAttachments(USER_ID, [{ uploadId: UPLOAD_ID }]),
      ).rejects.toThrow(/Nothing has been uploaded/);
    });

    it("applies the draft's total size limit across uploaded and inline files", async () => {
      const halfLimit = Buffer.alloc(
        MCP_DRAFTS.MAX_ATTACHMENT_TOTAL_BYTES / 2 + 1,
      ).toString("base64");
      repository.find.mockResolvedValue([uploadedSlot({ content: halfLimit })]);
      await expect(
        service.resolveAttachments(USER_ID, [
          { ...inline, content: halfLimit },
          { uploadId: UPLOAD_ID },
        ]),
      ).rejects.toThrow(/at most 10 MB/);
    });
  });

  describe("discardUsed", () => {
    it("deletes only the user's referenced slots", async () => {
      await service.discardUsed(USER_ID, [{ uploadId: UPLOAD_ID }]);
      expect(repository.delete).toHaveBeenCalledWith(
        expect.objectContaining({ userId: USER_ID }),
      );
    });

    it("does nothing when no attachment was an upload", async () => {
      await service.discardUsed(USER_ID, []);
      expect(repository.delete).not.toHaveBeenCalled();
    });
  });
});
