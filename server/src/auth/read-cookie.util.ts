import { Request } from "express";

/**
 * Reads one cookie from the raw Cookie header (the app runs without
 * cookie-parser). Returns null when the cookie is absent.
 */
export function readCookie(req: Request, name: string): string | null {
  const cookieHeader = req?.headers?.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx > 0 && part.slice(0, eqIdx).trim() === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}
