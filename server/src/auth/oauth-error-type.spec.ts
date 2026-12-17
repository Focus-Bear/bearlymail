import { OAUTH_ERROR_TYPES } from "../constants/auth-constants";
import { MISSING_GMAIL_PERMISSION_MESSAGE } from "../constants/google-oauth-scopes";
import { determineOAuthErrorType } from "./oauth-error-type";

describe("determineOAuthErrorType", () => {
  it.each([
    "AADSTS65004: User declined to consent to access the app.",
    "AADSTS90094: Administrator consent is required.",
    "AADSTS90095: Admin consent is required. Request access from your admin.",
  ])("treats %j as Microsoft consent still being needed", (message) => {
    expect(determineOAuthErrorType(message)).toBe(
      OAUTH_ERROR_TYPES.MICROSOFT_CONSENT_NEEDED,
    );
  });

  it.each([
    ["AADSTS50011: The redirect URI does not match.", "auth_error"],
    ["AADSTS650041: Some other Microsoft error.", "auth_error"],
    ["Authentication failed", "auth_error"],
    ["Your account is pending approval.", "pending_approval"],
    ["Please join the waitlist first.", "not_on_waitlist"],
    [MISSING_GMAIL_PERMISSION_MESSAGE, "missing_gmail_permission"],
  ])("maps %j to %s", (message, expected) => {
    expect(determineOAuthErrorType(message)).toBe(expected);
  });
});
