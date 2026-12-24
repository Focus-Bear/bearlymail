import {
  BadRequestException,
  Controller,
  Param,
  Put,
  Request,
  UseGuards,
} from "@nestjs/common";

import { MCP_ATTACHMENT_UPLOADS } from "../constants/mcp-server.constants";
import {
  AttachmentUploadRequest,
  McpAttachmentUploadGuard,
} from "./mcp-attachment-upload.guard";
import { McpAttachmentUploadsService } from "./mcp-attachment-uploads.service";

/**
 * Where an MCP client sends a file it reserved a slot for with
 * create_attachment_upload: the request body is the file's raw bytes.
 */
@Controller(MCP_ATTACHMENT_UPLOADS.ROUTE)
@UseGuards(McpAttachmentUploadGuard)
export class McpAttachmentUploadController {
  constructor(private readonly uploadsService: McpAttachmentUploadsService) {}

  @Put(`:${MCP_ATTACHMENT_UPLOADS.ID_PARAM}`)
  async upload(
    @Param(MCP_ATTACHMENT_UPLOADS.ID_PARAM) uploadId: string,
    @Request() req: AttachmentUploadRequest,
  ) {
    const { body } = req;
    if (!Buffer.isBuffer(body) || body.byteLength === 0) {
      throw new BadRequestException(
        "Send the file's bytes as the request body",
      );
    }
    const sizeBytes = await this.uploadsService.storeContent(uploadId, body);
    return { attachmentId: uploadId, sizeBytes, uploaded: true };
  }
}
