import { TFunction } from 'i18next';

import {
  ERROR_TYPE_AUTH_ERROR,
  ERROR_TYPE_MICROSOFT_CONSENT_NEEDED,
  ERROR_TYPE_MISSING_GMAIL_PERMISSION,
} from 'constants/strings';

export type AuthErrorType =
  | typeof ERROR_TYPE_MISSING_GMAIL_PERMISSION
  | typeof ERROR_TYPE_MICROSOFT_CONSENT_NEEDED
  | typeof ERROR_TYPE_AUTH_ERROR;

export interface AuthErrorContent {
  title: string;
  description: string;
  /** Extra steps shown under the description, one per line. */
  nextSteps?: string[];
  /** Offers to go straight back to Google's consent screen to tick Gmail. */
  showGrantGmailButton?: boolean;
}

/**
 * Decides what the /auth-error page says. Sign-up is open, so no variant ever
 * offers a waitlist: every error keeps the user able to go back and retry.
 */
export function getAuthErrorContent(errorType: string, errorMessage: string, translate: TFunction): AuthErrorContent {
  switch (errorType) {
    case ERROR_TYPE_MISSING_GMAIL_PERMISSION:
      return {
        title: translate('auth.errors.missingGmailPermission.title', 'BearlyMail needs access to your Gmail'),
        description: translate(
          'auth.errors.missingGmailPermission.description',
          "Google's permission screen let you sign in without allowing Gmail access, so BearlyMail can't see your inbox. Sign in again and, on the Google screen, tick the boxes to read, compose and send email (or choose \"Select all\")."
        ),
        showGrantGmailButton: true,
      };
    case ERROR_TYPE_MICROSOFT_CONSENT_NEEDED:
      return {
        title: translate('auth.errors.microsoftConsentNeeded.title'),
        description: translate('auth.errors.microsoftConsentNeeded.description'),
        nextSteps: [
          translate('auth.errors.microsoftConsentNeeded.stepAskAdmin'),
          translate('auth.errors.microsoftConsentNeeded.stepRetry'),
          translate('auth.errors.microsoftConsentNeeded.stepOtherAccount'),
        ],
      };
    default:
      return {
        title: translate('auth.errors.generic.title', 'Authentication Error'),
        description: errorMessage,
      };
  }
}
