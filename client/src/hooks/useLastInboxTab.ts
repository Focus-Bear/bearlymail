import { useState } from 'react';
import { InboxMode } from 'types/email';

import { INBOX_TAB_MODES, MODE_TRIAGE } from 'constants/strings';

function isInboxTab(mode: InboxMode): boolean {
  return INBOX_TAB_MODES.includes(mode);
}

/**
 * The last of Triage / Action / Follow Up the user had open, so a view reached from
 * the overflow menu (e.g. Sent) can send them back to the tab they came from.
 * Falls back to Triage when the page was opened straight onto such a view.
 */
export function useLastInboxTab(mode: InboxMode): InboxMode {
  const [lastTab, setLastTab] = useState<InboxMode>(isInboxTab(mode) ? mode : MODE_TRIAGE);
  // Adjusting state while rendering (not in an effect) avoids a render with the stale tab.
  if (isInboxTab(mode) && mode !== lastTab) {
    setLastTab(mode);
  }
  return isInboxTab(mode) ? mode : lastTab;
}
