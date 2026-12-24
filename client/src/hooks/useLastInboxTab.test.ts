import { renderHook } from '@testing-library/react';
import { InboxMode } from 'types/email';

import { MODE_ACTION, MODE_BLOCKED, MODE_FOLLOW_UP, MODE_SENT, MODE_TRIAGE } from 'constants/strings';

import { useLastInboxTab } from './useLastInboxTab';

describe('useLastInboxTab', () => {
  it('remembers the tab the user left for an overflow view', () => {
    const { result, rerender } = renderHook(({ mode }: { mode: InboxMode }) => useLastInboxTab(mode), {
      initialProps: { mode: MODE_ACTION as InboxMode },
    });

    rerender({ mode: MODE_SENT });
    expect(result.current).toBe(MODE_ACTION);

    rerender({ mode: MODE_FOLLOW_UP });
    rerender({ mode: MODE_BLOCKED });
    expect(result.current).toBe(MODE_FOLLOW_UP);
  });

  it('falls back to Triage when the page opened straight onto Sent', () => {
    const { result } = renderHook(() => useLastInboxTab(MODE_SENT));

    expect(result.current).toBe(MODE_TRIAGE);
  });
});
