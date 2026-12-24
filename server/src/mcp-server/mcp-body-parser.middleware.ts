import {
  json,
  NextFunction,
  raw,
  Request,
  RequestHandler,
  Response,
} from "express";

import {
  MCP_ATTACHMENT_UPLOADS,
  MCP_SERVER,
} from "../constants/mcp-server.constants";

const parseMcpJson: RequestHandler = json({
  limit: MCP_SERVER.MAX_REQUEST_BODY,
});

/**
 * JSON parser for `POST /mcp` with a larger limit than the app-wide 100kb one,
 * because create_draft/update_draft carry attachments as base64. It must be
 * mounted before Nest registers its own parser (which skips an already-parsed
 * body); a route middleware in the module would run after that parser had
 * already refused the request.
 *
 * It is a named wrapper, not express's `json()` itself: Nest skips its global
 * JSON parser when any middleware named `jsonParser` is already registered, so
 * mounting `json()` directly, even on one path, would leave every other route
 * with an unparsed body.
 */
export function mcpJsonBodyParser(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  parseMcpJson(req, res, next);
}

const parseUploadBytes: RequestHandler = raw({
  type: () => true,
  limit: MCP_ATTACHMENT_UPLOADS.MAX_BYTES,
});

/**
 * Reads an attachment upload's body as raw bytes whatever Content-Type the
 * client sent, so a JSON or form file isn't parsed into an object. Mounted
 * before `mcpJsonBodyParser`, whose path prefix also covers this route.
 */
export function mcpAttachmentUploadBodyParser(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  parseUploadBytes(req, res, next);
}
