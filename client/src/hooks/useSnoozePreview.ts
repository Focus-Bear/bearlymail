import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { humanizeDuration, parseDurationToDate } from 'utils/parseDuration';

import { SNOOZE_PREVIEW_KEYS } from 'constants/snooze';

interface SnoozePreview {
  /** "Reappears …" text; null unless the snooze can be confirmed. */
  previewText: string | null;
  /** Why the typed time can't be confirmed; null when it can, or nothing is typed. */
  hintText: string | null;
  canConfirm: boolean;
}

/**
 * Reads a typed snooze time for the per-email and bulk snooze forms. Only a
 * time we can read that is still ahead may be confirmed: the server quietly
 * snoozes unreadable text for 1 hour, and a past time ("1pm" typed at 3pm)
 * brings the email straight back.
 */
export function useSnoozePreview(duration: string): SnoozePreview {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;

  return useMemo(() => {
    if (!duration?.trim()) {
      return { previewText: null, hintText: null, canConfirm: false };
    }
    const now = new Date();
    const date = parseDurationToDate(duration, now, locale);
    const preview = humanizeDuration(duration, locale, now, SNOOZE_PREVIEW_KEYS);
    if (!date || !preview) {
      return { previewText: null, hintText: t('emailActions.snoozeNotUnderstood'), canConfirm: false };
    }
    if (date.getTime() <= now.getTime()) {
      return { previewText: null, hintText: t('emailActions.snoozeInPast'), canConfirm: false };
    }
    return { previewText: t(preview.i18nKey, preview.values), hintText: null, canConfirm: true };
  }, [duration, locale, t]);
}
