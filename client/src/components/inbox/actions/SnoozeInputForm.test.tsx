/**
 * On a phone the snooze form puts its label on its own line, lets the input fill the row,
 * makes Confirm / Cancel thumb-sized and uses 16px input text (smaller makes iOS Safari
 * zoom in on focus). Desktop keeps the compact inline form.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Email } from 'types/email';

import { SnoozeInputForm } from 'components/inbox/actions/SnoozeInputForm';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));

const breakpoints = vi.hoisted(() => ({ isMobile: false }));
vi.mock('hooks/useResponsiveBreakpoints', () => ({
  useResponsiveBreakpoints: () => ({ isMobile: breakpoints.isMobile, isTablet: false, isDesktop: !breakpoints.isMobile }),
}));

const email = { id: 'email-1' } as Email;

function renderForm(snoozeValue = '') {
  const onConfirm = vi.fn();
  render(
    <SnoozeInputForm
      email={email}
      snoozeValue={snoozeValue}
      onValueChange={vi.fn()}
      onConfirm={onConfirm}
      onCancel={vi.fn()}
    />
  );
  return { onConfirm };
}

describe('SnoozeInputForm layout', () => {
  afterEach(() => {
    breakpoints.isMobile = false;
  });

  it('gives Confirm and Cancel a thumb-sized height and a 16px input on mobile', () => {
    breakpoints.isMobile = true;
    renderForm('4h');

    expect(screen.getByRole('button', { name: 'common.confirm' }).style.minHeight).toBe('40px');
    expect(screen.getByRole('button', { name: 'common.cancel' }).style.minHeight).toBe('40px');
    const input = screen.getByPlaceholderText('emailActions.snoozePlaceholder');
    expect(input.style.fontSize).toBe('1rem');
    expect(input.style.minWidth).toBe('0px');
    expect(screen.getByText('emailActions.snoozeUntil').style.flexBasis).toBe('100%');
  });

  it('keeps the compact inline form on desktop', () => {
    renderForm('4h');

    expect(screen.getByRole('button', { name: 'common.confirm' }).style.minHeight).toBe('');
    expect(screen.getByPlaceholderText('emailActions.snoozePlaceholder').style.width).toBe('120px');
    expect(screen.getByText('emailActions.snoozeUntil').style.flexBasis).toBe('');
  });
});

describe('SnoozeInputForm confirm gate (#539)', () => {
  it('enables Confirm once the time is understood', () => {
    renderForm('4h');

    expect(screen.getByRole('button', { name: 'common.confirm' })).toBeEnabled();
    expect(screen.queryByTestId('snooze-hint')).toBeNull();
  });

  it('keeps Confirm disabled and says so when the time is not understood', () => {
    renderForm('whenever works');

    expect(screen.getByRole('button', { name: 'common.confirm' })).toBeDisabled();
    expect(screen.getByTestId('snooze-hint')).toHaveTextContent('emailActions.snoozeNotUnderstood');
  });

  describe('at 3pm on a Tuesday', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 15, 0, 0) });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each(['1pm', 'yesterday'])('refuses "%s", which has already passed', value => {
      const { onConfirm } = renderForm(value);

      fireEvent.keyDown(screen.getByPlaceholderText('emailActions.snoozePlaceholder'), { key: 'Enter' });

      expect(onConfirm).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'common.confirm' })).toBeDisabled();
      expect(screen.getByTestId('snooze-hint')).toHaveTextContent('emailActions.snoozeInPast');
      expect(screen.queryByTestId('snooze-humanized-preview')).toBeNull();
    });

    it.each(['monday', 'mon 9am'])('takes "%s" as the Monday to come', value => {
      const { onConfirm } = renderForm(value);

      fireEvent.keyDown(screen.getByPlaceholderText('emailActions.snoozePlaceholder'), { key: 'Enter' });

      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('snooze-humanized-preview')).toHaveTextContent('emailActions.snoozePreviewDate');
      expect(screen.queryByTestId('snooze-hint')).toBeNull();
    });

    it.each(['monday in 2 weeks', '3 days 9am'])('asks again instead of guessing the day of "%s"', value => {
      const { onConfirm } = renderForm(value);

      fireEvent.keyDown(screen.getByPlaceholderText('emailActions.snoozePlaceholder'), { key: 'Enter' });

      expect(onConfirm).not.toHaveBeenCalled();
      expect(screen.getByTestId('snooze-hint')).toHaveTextContent('emailActions.snoozeNotUnderstood');
      expect(screen.queryByTestId('snooze-humanized-preview')).toBeNull();
    });

    it('accepts a time later the same day', () => {
      const { onConfirm } = renderForm('5pm');

      fireEvent.keyDown(screen.getByPlaceholderText('emailActions.snoozePlaceholder'), { key: 'Enter' });

      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('snooze-humanized-preview')).toHaveTextContent('emailActions.snoozePreviewToday');
      expect(screen.queryByTestId('snooze-hint')).toBeNull();
    });
  });
});
