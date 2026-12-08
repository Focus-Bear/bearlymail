import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18n';

import { NEXT_STEP_TEST_IDS, NextStepWorkLinks } from './NextStepWorkLinks';

function renderLinks(props: Partial<React.ComponentProps<typeof NextStepWorkLinks>> = {}) {
  const onOpenAction = vi.fn();
  const onOpenFollowUp = vi.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <NextStepWorkLinks
        actionCount={3}
        followUpCount={2}
        onOpenAction={onOpenAction}
        onOpenFollowUp={onOpenFollowUp}
        {...props}
      />
    </I18nextProvider>
  );
  return { onOpenAction, onOpenFollowUp };
}

describe('NextStepWorkLinks', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('recommends Action then Follow Up, with both tab names as links', () => {
    const { onOpenAction, onOpenFollowUp } = renderLinks();

    expect(screen.getByTestId('next-step-work').textContent).toContain('deal with the emails you starred');
    const actionLink = screen.getByTestId(NEXT_STEP_TEST_IDS.ACTION_LINK);
    const followUpLink = screen.getByTestId(NEXT_STEP_TEST_IDS.FOLLOW_UP_LINK);
    expect(actionLink.textContent).toBe('Action (3)');
    expect(followUpLink.textContent).toBe('Follow Up (2)');

    fireEvent.click(actionLink);
    expect(onOpenAction).toHaveBeenCalledTimes(1);
    fireEvent.click(followUpLink);
    expect(onOpenFollowUp).toHaveBeenCalledTimes(1);
  });

  it('only mentions Action when nothing is waiting in Follow Up', () => {
    renderLinks({ followUpCount: 0 });
    expect(screen.getByTestId(NEXT_STEP_TEST_IDS.ACTION_LINK)).toBeTruthy();
    expect(screen.queryByTestId(NEXT_STEP_TEST_IDS.FOLLOW_UP_LINK)).toBeNull();
  });

  it('only mentions Follow Up when nothing is waiting in Action', () => {
    renderLinks({ actionCount: 0 });
    expect(screen.queryByTestId(NEXT_STEP_TEST_IDS.ACTION_LINK)).toBeNull();
    expect(screen.getByTestId(NEXT_STEP_TEST_IDS.FOLLOW_UP_LINK).textContent).toBe('Follow Up (2)');
  });

  it('renders nothing when no work is waiting', () => {
    renderLinks({ actionCount: 0, followUpCount: 0 });
    expect(screen.queryByTestId('next-step-work')).toBeNull();
  });
});
