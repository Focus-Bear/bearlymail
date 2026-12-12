import axios from 'axios';

import { BOOKING_PAGE_DISABLED } from 'constants/strings';

/**
 * Reads NestJS-style `{ message: string | string[] }` from an Axios error body.
 */
export function getAxiosResponseErrorMessage(error: unknown): string | undefined {
  if (!axios.isAxiosError(error) || !error.response?.data) {
    return undefined;
  }
  const responseData = error.response.data as { message?: string | string[] };
  if (typeof responseData.message === 'string') {
    return responseData.message;
  }
  if (Array.isArray(responseData.message)) {
    return responseData.message.join(', ');
  }
  return undefined;
}

/** True when a public booking request was refused because the host turned their booking page off. */
export function isBookingPageTurnedOff(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }
  return (error.response?.data as { error?: unknown } | undefined)?.error === BOOKING_PAGE_DISABLED;
}

/**
 * The message for a failed load or booking on the public booking page. The host
 * sees the server's reason (or their fallback); a visitor always sees the friendly message.
 */
export function getBookingFailureMessage(
  error: unknown,
  isHostView: boolean,
  guestMessage: string,
  hostFallback?: string
): string {
  if (!isHostView) {
    return guestMessage;
  }
  return getAxiosResponseErrorMessage(error) ?? hostFallback ?? guestMessage;
}
