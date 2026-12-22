import { AUTH_CONSTANTS, SESSION_RENEWAL } from "../constants/auth-constants";
import { MILLISECONDS } from "../constants/time-constants";

/** Session JWT claims carried over when the cookie is re-issued. */
export interface SessionClaims {
  sub: string;
  email?: string;
  mfaVerified?: boolean;
  mfaVerifiedAt?: number;
  /** Epoch ms of the sign-in that started this session; renewals keep it. */
  authTime?: number;
  iat?: number;
  exp?: number;
}

export interface SessionRenewal {
  claims: SessionClaims;
  /** Cookie and token lifetime: never past the session's absolute cap. */
  lifetimeMs: number;
}

/**
 * The replacement session token for a cookie old enough to renew, or null
 * when it is still fresh or the session has reached its absolute lifetime.
 * Tokens issued before `authTime` existed count from their own issue time.
 */
export function planSessionRenewal(
  payload: SessionClaims,
  nowMs: number,
): SessionRenewal | null {
  if (!Number.isFinite(payload.iat)) return null;
  const issuedAtMs = (payload.iat as number) * MILLISECONDS.SECOND;
  if (nowMs - issuedAtMs < SESSION_RENEWAL.RENEW_AFTER_MS) return null;
  const authTime = payload.authTime ?? issuedAtMs;
  const remainingMs = authTime + SESSION_RENEWAL.MAX_LIFETIME_MS - nowMs;
  if (remainingMs <= SESSION_RENEWAL.RENEW_AFTER_MS) return null;
  const { iat: _iat, exp: _exp, ...claims } = payload;
  return {
    claims: { ...claims, authTime },
    lifetimeMs: Math.min(AUTH_CONSTANTS.COOKIE_MAX_AGE_MS, remainingMs),
  };
}
