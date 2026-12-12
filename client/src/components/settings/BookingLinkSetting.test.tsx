import { fireEvent, render, screen } from '@testing-library/react';

import { BookingLinkSetting } from './BookingLinkSetting';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const renderSetting = (isEnabled: boolean, onToggle = vi.fn()) =>
  render(
    <BookingLinkSetting
      userId="user-1"
      isEnabled={isEnabled}
      onToggle={onToggle}
      linkCopied={false}
      onCopyLink={vi.fn()}
      labelStyle={{}}
    />
  );

describe('BookingLinkSetting', () => {
  it('shows the link and Copy Link while the booking page is on', () => {
    renderSetting(true);

    expect(screen.getByText(`${window.location.origin}/book/user-1`)).toBeInTheDocument();
    expect(screen.getByText('settings.schedulingPreferences.copyLink')).toBeInTheDocument();
    expect(screen.getByTestId('booking-page-toggle')).toHaveAttribute('aria-checked', 'true');
  });

  it('turns the booking page off from the switch', () => {
    const onToggle = vi.fn();
    renderSetting(true, onToggle);

    fireEvent.click(screen.getByTestId('booking-page-toggle'));

    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('hides the link and explains what off means while it is off', () => {
    renderSetting(false);

    expect(screen.queryByText(`${window.location.origin}/book/user-1`)).not.toBeInTheDocument();
    expect(screen.queryByText('settings.schedulingPreferences.copyLink')).not.toBeInTheDocument();
    expect(screen.getByTestId('booking-page-off-note')).toHaveTextContent(
      'settings.schedulingPreferences.bookingPageOff'
    );
  });
});
