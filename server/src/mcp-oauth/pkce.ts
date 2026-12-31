import { createHash, timingSafeEqual } from "crypto";

import { MCP_OAUTH } from "../constants/mcp-oauth.constants";

/**
 * RFC 7636 §4.2 S256 code challenge: BASE64URL(SHA256(code_verifier)). The
 * spec fixes this transform, and the verifier is a single-use random value
 * (at least 256 bits of entropy), not a password, so a fast unsalted hash is
 * what the protocol requires; a password KDF would break interoperability.
 */
export function pkceS256Challenge(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}

/** RFC 7636 §4.6: the verifier is well-formed and its S256 challenge matches, compared in constant time. */
export function isValidPkceVerifier(
  codeVerifier: string,
  codeChallenge: string,
): boolean {
  if (!MCP_OAUTH.CODE_VERIFIER_PATTERN.test(codeVerifier)) return false;
  const computed = Buffer.from(pkceS256Challenge(codeVerifier));
  const expected = Buffer.from(codeChallenge);
  return (
    computed.length === expected.length && timingSafeEqual(computed, expected)
  );
}
