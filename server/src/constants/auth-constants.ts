/**
 * Authentication-related constants
 * Use these instead of magic numbers for auth operations
 */

import { HOURS, MILLISECONDS } from "./time-constants";

const DAYS_PER_WEEK = 7;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const SESSION_MAX_LIFETIME_DAYS = 30;

export const AUTH_CONSTANTS = {
  // Minimum password length required for user accounts (OWASP ASVS v4.0 req 2.1.1)
  MIN_PASSWORD_LENGTH: 12,
  // Number of salt rounds for bcrypt password hashing (OWASP ASVS v4.0 req 2.4.1 recommends ≥12)
  BCRYPT_SALT_ROUNDS: 12,
  // Cookie max-age in milliseconds — matches the JWT "7d" expiry in auth.module.ts
  COOKIE_MAX_AGE_MS:
    DAYS_PER_WEEK *
    HOURS_PER_DAY *
    MINUTES_PER_HOUR *
    SECONDS_PER_MINUTE *
    MS_PER_SECOND,
  // Name of the HttpOnly cookie used to store the JWT (OWASP ASVS req 3.4.2)
  COOKIE_NAME: "access_token",
  // How long an MFA elevation stays valid for admin access after the user passes
  // TOTP. This is a *recency* window enforced by AdminGuard — NOT a cookie/JWT
  // expiry. The session cookie keeps its normal 7d life, so an expired elevation
  // makes admin endpoints prompt for re-verification instead of logging the user
  // out entirely (SAQ Q35 / GAP-2).
  MFA_ELEVATION_TTL_MS: HOURS.EIGHT * MILLISECONDS.HOUR,
} as const;

/**
 * Sliding browser session. A session cookie older than RENEW_AFTER_MS is
 * re-issued for another COOKIE_MAX_AGE_MS on the next authenticated request,
 * so an active user stays signed in. MAX_LIFETIME_MS caps how long that can go
 * on after the original sign-in (OWASP ASVS 3.3.2: periodic re-authentication
 * even while active, 30 days at L1).
 */
export const SESSION_RENEWAL = {
  RENEW_AFTER_MS: MILLISECONDS.DAY,
  MAX_LIFETIME_MS: SESSION_MAX_LIFETIME_DAYS * MILLISECONDS.DAY,
} as const;

/**
 * `type` query param on the /auth-error redirect. The client's AuthError page
 * switches on these exact values (client/src/constants/strings.ts).
 */
export const OAUTH_ERROR_TYPES = {
  PENDING_APPROVAL: "pending_approval",
  NOT_ON_WAITLIST: "not_on_waitlist",
  MISSING_GMAIL_PERMISSION: "missing_gmail_permission",
  MICROSOFT_CONSENT_NEEDED: "microsoft_consent_needed",
  AUTH_ERROR: "auth_error",
} as const;

/**
 * Microsoft sign-in codes meaning nobody has granted BearlyMail access yet.
 * Microsoft sends 65004 both when the user presses Cancel and when they request
 * admin approval and then press "Back to app", so the two can't be told apart.
 * 90094 means an admin must consent; 90095 is the request-approval screen.
 */
export const MICROSOFT_CONSENT_ERROR_CODES = [
  "AADSTS65004",
  "AADSTS90094",
  "AADSTS90095",
] as const;

// Number of random bytes for password reset token generation
export const TOKEN_BYTES = 32;

// Token validity window: 10 minutes in milliseconds (ASVS 2.10.3 requires ≤10 min for password reset tokens)
export const TOKEN_EXPIRY_MS = 10 * MILLISECONDS.MINUTE;

// Step-up token validity: 15 minutes (OWASP ASVS req 4.2.1)
export const STEP_UP_TOKEN_EXPIRY_MINUTES = 15;

/**
 * Machine codes stored in `users.lastLogoutReason` when an account is flagged
 * for re-login. Values are persisted and shown in the admin dashboard, so never
 * rename them — only the keys.
 */
export const RELOGIN_REASONS = {
  GMAIL_SYNC_AUTH_ERROR: "gmail_sync_auth_error",
  GMAIL_INSUFFICIENT_SCOPE: "gmail_insufficient_scope",
  GMAIL_ATTACHMENT_AUTH_ERROR: "gmail_attachment_auth_error",
  GMAIL_RAW_MESSAGE_AUTH_ERROR: "gmail_raw_message_auth_error",
} as const;
