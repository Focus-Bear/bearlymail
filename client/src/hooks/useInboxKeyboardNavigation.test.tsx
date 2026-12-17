import React, { useRef, useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import type { Email } from 'types/email';

import { SPLIT_DIVIDER_ID } from 'constants/splitView';
import { KEY_ARROW_DOWN, KEY_ENTER, KEY_ESCAPE, KEY_TAB } from 'constants/strings';

import { useInboxKeyboardNavigation } from './useInboxKeyboardNavigation';

/**
 * A split view with an email open; the email body stands in for the reply
 * composer, whose own Esc handling (asking before discarding a reply) calls
 * preventDefault when `handlesEscape` is set.
 */
const SplitViewHarness: React.FC<{ closeEmail: () => void; handlesEscape: boolean }> = ({
  closeEmail,
  handlesEscape,
}) => {
  const emailListRef = useRef<HTMLDivElement>(null);
  const emailDetailRef = useRef<HTMLDivElement>(null);
  useInboxKeyboardNavigation({
    emails: [],
    selectedEmailIndex: -1,
    setSelectedEmailIndex: vi.fn(),
    splitView: { isMobile: false, selectedEmailId: 'email-1', closeEmail } as never,
    onEmailSelect: vi.fn(),
    emailListRef,
    emailDetailRef,
  });
  return (
    <div
      ref={emailDetailRef}
      onKeyDown={event => {
        if (handlesEscape && event.key === KEY_ESCAPE) {
          event.preventDefault();
        }
      }}
    >
      <div data-testid="email-body" tabIndex={0} />
    </div>
  );
};

describe('useInboxKeyboardNavigation — Escape in the split view', () => {
  it('closes the open email', () => {
    const closeEmail = vi.fn();
    const { getByTestId } = render(<SplitViewHarness closeEmail={closeEmail} handlesEscape={false} />);

    fireEvent.keyDown(getByTestId('email-body'), { key: KEY_ESCAPE });

    expect(closeEmail).toHaveBeenCalledTimes(1);
  });

  it('leaves the email open when something inside it already handled Escape', () => {
    const closeEmail = vi.fn();
    const { getByTestId } = render(<SplitViewHarness closeEmail={closeEmail} handlesEscape />);

    fireEvent.keyDown(getByTestId('email-body'), { key: KEY_ESCAPE });

    expect(closeEmail).not.toHaveBeenCalled();
  });
});

/**
 * The inbox lists one row per work item (the server folds a PR, its issue and
 * its CI runs into the newest thread), so arrow keys step item by item and
 * Enter opens the item.
 */
const ListHarness: React.FC<{ emails: Email[]; onEmailSelect: (emailId: string) => void }> = ({
  emails,
  onEmailSelect,
}) => {
  const emailListRef = useRef<HTMLDivElement>(null);
  const emailDetailRef = useRef<HTMLDivElement>(null);
  const [selectedEmailIndex, setSelectedEmailIndex] = useState(0);
  useInboxKeyboardNavigation({
    emails,
    selectedEmailIndex,
    setSelectedEmailIndex,
    splitView: { isMobile: false, selectedEmailId: null, closeEmail: vi.fn() } as never,
    onEmailSelect,
    emailListRef,
    emailDetailRef,
  });
  return <div ref={emailListRef} data-testid="email-list" tabIndex={0} data-selected={selectedEmailIndex} />;
};

describe('useInboxKeyboardNavigation — work items', () => {
  const rows = [
    { id: 'pr-item', workItemKey: 'item-1' },
    { id: 'newsletter', workItemKey: null },
    { id: 'jira-item', workItemKey: 'item-2' },
  ] as Email[];

  it('moves one work item at a time and opens the item under the cursor', () => {
    const onEmailSelect = vi.fn();
    const { getByTestId } = render(<ListHarness emails={rows} onEmailSelect={onEmailSelect} />);
    const list = getByTestId('email-list');
    list.focus();

    fireEvent.keyDown(list, { key: KEY_ARROW_DOWN });
    fireEvent.keyDown(list, { key: KEY_ARROW_DOWN });
    fireEvent.keyDown(list, { key: KEY_ARROW_DOWN });
    expect(list).toHaveAttribute('data-selected', '2');

    fireEvent.keyDown(list, { key: KEY_ENTER });
    expect(onEmailSelect).toHaveBeenCalledWith('jira-item', expect.anything());
  });
});

const TabHarness: React.FC<{ hasDivider: boolean }> = ({ hasDivider }) => {
  const emailListRef = useRef<HTMLDivElement>(null);
  const emailDetailRef = useRef<HTMLDivElement>(null);
  useInboxKeyboardNavigation({
    emails: [],
    selectedEmailIndex: -1,
    setSelectedEmailIndex: vi.fn(),
    splitView: { isMobile: false, selectedEmailId: 'email-1', closeEmail: vi.fn() } as never,
    onEmailSelect: vi.fn(),
    emailListRef,
    emailDetailRef,
  });
  return (
    <>
      <div ref={emailListRef}>
        <button data-testid="list-button" />
      </div>
      {hasDivider && <div id={SPLIT_DIVIDER_ID} data-testid="divider" tabIndex={0} />}
      <div ref={emailDetailRef}>
        <button data-testid="detail-button" />
      </div>
    </>
  );
};

describe('useInboxKeyboardNavigation — Tab between the list and the open email', () => {
  it.each([
    { from: 'list-button', shiftKey: false },
    { from: 'detail-button', shiftKey: true },
  ])('stops on the divider when leaving $from', ({ from, shiftKey }) => {
    const { getByTestId } = render(<TabHarness hasDivider />);
    getByTestId(from).focus();

    fireEvent.keyDown(getByTestId(from), { key: KEY_TAB, shiftKey });

    expect(getByTestId('divider')).toHaveFocus();
  });

  it.each([
    { from: 'list-button', to: 'detail-button', shiftKey: false },
    { from: 'detail-button', to: 'list-button', shiftKey: true },
  ])('goes from $from to $to when there is no divider', ({ from, to, shiftKey }) => {
    const { getByTestId } = render(<TabHarness hasDivider={false} />);
    getByTestId(from).focus();

    fireEvent.keyDown(getByTestId(from), { key: KEY_TAB, shiftKey });

    expect(getByTestId(to)).toHaveFocus();
  });
});
