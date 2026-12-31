import { POSTHOG_NO_CAPTURE_CLASS } from 'constants/analytics-events';

/**
 * Revoking the object URL in the same tick as the click can abort a large
 * download before the browser has finished reading the blob, so the URL is
 * kept alive for a while after the save starts.
 */
export const OBJECT_URL_REVOKE_DELAY_MS = 60_000;

/** Saves `blob` to the user's downloads folder under `filename`. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  // PostHog would record this click, and the file name in `download` with it.
  link.className = POSTHOG_NO_CAPTURE_CLASS;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY_MS);
}
