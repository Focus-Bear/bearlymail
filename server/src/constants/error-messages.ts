export const ERROR_MESSAGES = {
  EMAIL_NOT_FOUND: "Email not found",
  USER_NOT_FOUND: "User not found",
  ACCOUNT_DELETION_BILLING_NOT_CANCELLED:
    "We couldn't cancel your BearlyMail subscription, so your account has not been deleted. Please try again, or contact support.",
  THREAD_NOT_FOUND: "Thread not found",
  CONTACT_NOT_FOUND: "Contact not found",
  DEAL_NOT_FOUND: "Deal not found",
  DEAL_NOTE_NOT_FOUND: "Deal note not found",
  FOLLOW_UP_NOT_FOUND: "Follow-up not found",
  GOOGLE_ACCOUNT_NOT_FOUND: "Google account not found",
  OFFICE365_ACCOUNT_NOT_FOUND: "Office 365 account not found",
  ZOHO_ACCOUNT_NOT_FOUND: "Zoho account not found",
  NOT_CONNECTED_TO_GMAIL: "User not connected to Gmail",
  GOOGLE_CALENDAR_NOT_CONNECTED: "Google Calendar not connected",
  GITHUB_TOKEN_NOT_CONFIGURED: "GitHub token not configured",
  GITHUB_TOKEN_INVALID: "GitHub token is invalid or expired",
  GITHUB_TOKEN_MISSING_PROJECT_SCOPE:
    "Your GitHub connection is missing the 'project' permission required to update project status. Please reconnect your GitHub account in Settings to grant the updated access.",
  REFRESH_TOKEN_MISSING: "Refresh token missing - please log in again",
  GMAIL_ACCESS_TOKEN_MISSING:
    "Gmail access token missing - please log in again",
  NO_EMAIL_PROVIDER: "No email provider connected",
  NO_RECIPIENTS: "At least one recipient is required",
  NO_UNSUBSCRIBE_OPTION: "This email has no way to unsubscribe",
  UNSUBSCRIBE_METHOD_CHANGED:
    "How this email can be unsubscribed from has changed — please confirm again",
  UNSAFE_UNSUBSCRIBE_URL:
    "This email's unsubscribe link points somewhere BearlyMail won't open",
  CUSTOM_FIELD_NOT_FOUND: "Custom field not found",
  FAILED_TO_SEND_REPLY: "Failed to send reply",
  FAILED_TO_SEND_EMAIL: "Failed to send email",
  GMAIL_RECONNECT_REQUIRED:
    "Gmail authorisation has expired. Please reconnect your account.",
  RAW_MESSAGE_UNSUPPORTED:
    "Downloading the original message isn't supported for this email provider yet",
  RAW_MESSAGE_NOT_FOUND:
    "The original message is no longer available from your email provider",
  TERMS_NOT_ACCEPTED:
    "Accept the Terms of Use before BearlyMail reads your email",
} as const;

export type ErrorMessage = (typeof ERROR_MESSAGES)[keyof typeof ERROR_MESSAGES];
