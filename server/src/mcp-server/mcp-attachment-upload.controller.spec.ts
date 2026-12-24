import { ConflictException, INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import {
  MCP_ATTACHMENT_UPLOADS,
  MCP_SERVER,
} from "../constants/mcp-server.constants";
import { McpAttachmentUploadController } from "./mcp-attachment-upload.controller";
import { McpAttachmentUploadGuard } from "./mcp-attachment-upload.guard";
import { McpAttachmentUploadsService } from "./mcp-attachment-uploads.service";
import {
  mcpAttachmentUploadBodyParser,
  mcpJsonBodyParser,
} from "./mcp-body-parser.middleware";

const UPLOAD_ID = "55555555-5555-4555-8555-555555555555";
const USER_ID = "user-1";
const SECRET = `${MCP_ATTACHMENT_UPLOADS.SECRET_PREFIX}secret`;
const UPLOAD_PATH = `/${MCP_ATTACHMENT_UPLOADS.ROUTE}/${UPLOAD_ID}`;
const PDF_BYTES = Buffer.from("%PDF-1.4 guide");

describe("PUT /mcp/attachment-uploads/:id", () => {
  let app: INestApplication;
  let uploadsService: {
    findSlotBySecret: jest.Mock;
    storeContent: jest.Mock;
  };

  beforeAll(async () => {
    uploadsService = { findSlotBySecret: jest.fn(), storeContent: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      controllers: [McpAttachmentUploadController],
      providers: [
        McpAttachmentUploadGuard,
        { provide: McpAttachmentUploadsService, useValue: uploadsService },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(`/${MCP_ATTACHMENT_UPLOADS.ROUTE}`, mcpAttachmentUploadBodyParser);
    app.use(`/${MCP_SERVER.ROUTE}`, mcpJsonBodyParser);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    uploadsService.findSlotBySecret.mockReset().mockResolvedValue({
      id: UPLOAD_ID,
      userId: USER_ID,
    });
    uploadsService.storeContent
      .mockReset()
      .mockImplementation(async (_id: string, bytes: Buffer) => bytes.length);
  });

  function put(path = UPLOAD_PATH) {
    return request(app.getHttpServer()).put(path);
  }

  it("stores the request body's bytes for the slot the secret opens", async () => {
    const response = await put()
      .set("Authorization", `Bearer ${SECRET}`)
      .set("Content-Type", "application/octet-stream")
      .send(PDF_BYTES);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      attachmentId: UPLOAD_ID,
      sizeBytes: PDF_BYTES.length,
      uploaded: true,
    });
    expect(uploadsService.findSlotBySecret).toHaveBeenCalledWith(
      UPLOAD_ID,
      SECRET,
    );
    const [uploadId, stored] = uploadsService.storeContent.mock.calls[0];
    expect(uploadId).toBe(UPLOAD_ID);
    expect(Buffer.compare(stored, PDF_BYTES)).toBe(0);
  });

  it("keeps a JSON file as bytes rather than parsing it", async () => {
    const json = '{"a":1}';
    await put()
      .set("Authorization", `Bearer ${SECRET}`)
      .set("Content-Type", "application/json")
      .send(json);
    const stored = uploadsService.storeContent.mock.calls[0][1] as Buffer;
    expect(stored.toString()).toBe(json);
  });

  it("answers 401 without a secret and 404 for a wrong one, storing nothing", async () => {
    const missing = await put().send(PDF_BYTES);
    expect(missing.status).toBe(401);

    uploadsService.findSlotBySecret.mockResolvedValue(null);
    const wrong = await put()
      .set("Authorization", "Bearer bm_upl_wrong")
      .send(PDF_BYTES);
    expect(wrong.status).toBe(404);

    const notAnId = await put(`/${MCP_ATTACHMENT_UPLOADS.ROUTE}/not-an-id`)
      .set("Authorization", `Bearer ${SECRET}`)
      .send(PDF_BYTES);
    expect(notAnId.status).toBe(404);
    expect(uploadsService.storeContent).not.toHaveBeenCalled();
  });

  it("answers 400 when there is no body", async () => {
    const response = await put().set("Authorization", `Bearer ${SECRET}`);
    expect(response.status).toBe(400);
    expect(uploadsService.storeContent).not.toHaveBeenCalled();
  });

  it("answers 409 when the slot already has its file", async () => {
    uploadsService.storeContent.mockRejectedValue(
      new ConflictException("This upload already has its file"),
    );
    const response = await put()
      .set("Authorization", `Bearer ${SECRET}`)
      .send(PDF_BYTES);
    expect(response.status).toBe(409);
  });

  it("refuses a file over the size limit", async () => {
    const response = await put()
      .set("Authorization", `Bearer ${SECRET}`)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.alloc(MCP_ATTACHMENT_UPLOADS.MAX_BYTES + 1));
    expect(response.status).toBe(413);
    expect(uploadsService.storeContent).not.toHaveBeenCalled();
  });
});
