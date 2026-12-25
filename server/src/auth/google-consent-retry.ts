import { Request, Response } from "express";

import {
  GOOGLE_CONSENT_REQUIRED_MESSAGE,
  GOOGLE_SIGN_IN_CONSENT,
  GOOGLE_SIGN_IN_WITH_CONSENT_PATH,
} from "../constants/google-oauth-scopes";
import { readCookie } from "./read-cookie.util";

/**
 * Where to send a Google sign-in callback that must go back through the
 * consent screen, or null to carry on. Retries once: the cookie set when
 * consent was requested makes a second failure fall through to the error page.
 * A callback that carries `state` is a connect flow, which already asked for
 * consent: restarting it as a plain sign-in would sign the browser in as the
 * mailbox being linked, so it never retries.
 */
export function takeGoogleConsentRetry(
  req: Request & { authError?: Error },
  res: Response,
  state?: string,
): string | null {
  const wasConsentRequested =
    readCookie(req, GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME) !== null;
  res.clearCookie(GOOGLE_SIGN_IN_CONSENT.COOKIE_NAME);
  const needsConsent =
    req.authError?.message === GOOGLE_CONSENT_REQUIRED_MESSAGE;
  return needsConsent && !wasConsentRequested && !state
    ? GOOGLE_SIGN_IN_WITH_CONSENT_PATH
    : null;
}
