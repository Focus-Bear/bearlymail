import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

import { ScheduleStep } from './ScheduleStep';

vi.mock('axios');
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('ScheduleStep', () => {
  it('starts on three batches and saves the chosen frequency on weekdays', async () => {
    vi.mocked(axios.put).mockResolvedValue({ data: {} });
    const onComplete = vi.fn();
    render(<ScheduleStep onComplete={onComplete} onBack={vi.fn()} />);

    expect(screen.getByRole('button', { name: /freq3Name/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: /freq2Name/ }));
    await userEvent.click(screen.getByRole('button', { name: /saveSchedule/ }));

    await waitFor(() => expect(onComplete).toHaveBeenCalled());
    expect(axios.put).toHaveBeenCalledWith(
      expect.stringContaining('/batch-schedule'),
      expect.objectContaining({ deliveryDays: [1, 2, 3, 4, 5], deliveryTimes: ['11:00', '15:00'], isEnabled: true })
    );
  });
});
