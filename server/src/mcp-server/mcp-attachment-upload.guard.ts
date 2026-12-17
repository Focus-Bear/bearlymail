import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { isUUID } from "class-validator";
import { Request } from "express";

import { MCP_ATTACHMENT_UPLOADS } from "../constants/mcp-server.constants";
import { extractBearerToken } from "../personal-access-tokens/personal-access-token.guard";
import { McpAttachmentUploadsService } from "./mcp-attachment-uploads.service";

export interface AttachmentUploadRequest extends Request {
  user: { userId: string };
}

/**
 * Authenticates a file upload by the slot's one-time secret, sent as a bearer
 * token so it stays out of URLs and access logs. The client uploading is a
 * plain HTTP tool (curl), which has no access to the MCP connection's token.
 *
 * Sets `req.user.userId` to the slot's owner, which the per-user encryption
 * interceptor keys on, so the file is encrypted with the same key the draft
 * tools later read it with. A wrong id, a wrong secret and an expired slot all
 * answer 404, so the endpoint doesn't reveal which ids exist.
 */
@Injectable()
export class McpAttachmentUploadGuard implements CanActivate {
  constructor(private readonly uploadsService: McpAttachmentUploadsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AttachmentUploadRequest>();
    const secret = extractBearerToken(request.headers.authorization);
    if (!secret) {
      throw new UnauthorizedException("Missing upload secret");
    }
    const uploadId = request.params[MCP_ATTACHMENT_UPLOADS.ID_PARAM];
    const slot =
      typeof uploadId === "string" && isUUID(uploadId)
        ? await this.uploadsService.findSlotBySecret(uploadId, secret)
        : null;
    if (!slot) {
      throw new NotFoundException("Unknown or expired attachment upload");
    }
    request.user = { userId: slot.userId };
    return true;
  }
}
