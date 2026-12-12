import React from 'react';
import { render, screen } from '@testing-library/react';
import { simulatePageTranslation } from 'test/simulatePageTranslation';

import { ButtonRow } from './ButtonRow';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const noop = () => undefined;

const baseProps = {
  isDisabled: false,
  sending: false,
  checkingTone: false,
  showSchedulePopup: false,
  buttonText: 'Send',
  onClose: noop,
  onSend: noop,
  onScheduleIconClick: noop,
  onSelectSuggestion: noop,
  onPickCustom: noop,
  onCloseSchedulePopup: noop,
};

describe('ButtonRow', () => {
  it('shows the spinner while sending', () => {
    const { rerender } = render(<ButtonRow {...baseProps} />);
    expect(screen.queryByTestId('inline-spinner')).not.toBeInTheDocument();

    rerender(<ButtonRow {...baseProps} sending buttonText="Sending..." />);

    expect(screen.getByTestId('inline-spinner')).toBeInTheDocument();
    expect(screen.getByText('Sending...')).toBeInTheDocument();
  });

  it('survives browser page translation when the send spinner appears', () => {
    const { container, rerender } = render(<ButtonRow {...baseProps} />);
    simulatePageTranslation(container);

    expect(() => rerender(<ButtonRow {...baseProps} checkingTone buttonText="Checking tone..." />)).not.toThrow();
    expect(screen.getByTestId('inline-spinner')).toBeInTheDocument();
    expect(() => rerender(<ButtonRow {...baseProps} />)).not.toThrow();
  });
});
