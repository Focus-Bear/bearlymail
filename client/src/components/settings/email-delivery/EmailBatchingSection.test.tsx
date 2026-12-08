import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { BatchSchedule } from 'hooks/settings/useBatchSchedule';

import { EmailBatchingSection } from './EmailBatchingSection';
import { TURN_OFF_BATCHING_HOLD_MS } from './TurnOffBatchingControl';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const TWICE_DAILY: BatchSchedule = {
  deliveryDays: [1, 2, 3, 4, 5],
  deliveryTimes: ['11:00', '15:00'],
  timezone: 'Australia/Melbourne',
  isEnabled: true,
  urgentBypassSchedule: true,
};

const HOLD_SHORT_MS = 1000;

const Harness: React.FC<{ onSave: (schedule: BatchSchedule) => Promise<boolean>; initial?: BatchSchedule }> = ({
  onSave,
  initial = TWICE_DAILY,
}) => {
  const [schedule, setSchedule] = useState(initial);
  return <EmailBatchingSection batchSchedule={schedule} onBatchScheduleChange={setSchedule} onSaveBatchSchedule={onSave} />;
};

const frequencyButton = (name: RegExp) => screen.getByRole('button', { name });
const turnOffButton = () => screen.getByRole('button', { name: 'settings.delivery.turnOff.label' });

describe('EmailBatchingSection', () => {
  it('has no preset radios and opens the onboarding picker, pre-filled, behind Change', async () => {
    render(<Harness onSave={vi.fn().mockResolvedValue(true)} />);

    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /freq2Name/ })).not.toBeInTheDocument();

    const change = screen.getByRole('button', { name: 'settings.delivery.change' });
    expect(change).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(change);

    expect(screen.getByRole('button', { name: 'settings.delivery.done' })).toHaveAttribute('aria-expanded', 'true');
    expect(frequencyButton(/freq2Name/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('combobox', { name: /setupWizard.schedule.timeAria/ })).toHaveLength(2);
    expect(screen.getByText('settings.delivery.days.label')).toBeVisible();
  });

  it('saves a new frequency as soon as it is picked', async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(<Harness onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.change' }));

    await userEvent.click(frequencyButton(/freq4Name/));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ isEnabled: true, deliveryTimes: ['10:00', '12:00', '14:00', '16:00'] })
      )
    );
    expect(await screen.findByText('settings.autosave.saved')).toBeInTheDocument();
  });

  it('saves an edited batch time in delivery order', async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(<Harness onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.change' }));

    const [firstMeridiem] = screen.getAllByRole('combobox', { name: /setupWizard.schedule.meridiemAria/ });
    await userEvent.selectOptions(firstMeridiem, 'PM');

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ deliveryTimes: ['15:00', '23:00'] })));
  });

  it('does not save a schedule with no delivery day, which would release every held email', async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(<Harness onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.change' }));

    for (const day of ['mon', 'tue', 'wed', 'thu']) {
      await userEvent.click(screen.getByRole('button', { name: `settings.delivery.days.${day}` }));
    }
    expect(onSave).toHaveBeenCalledTimes(4);

    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.days.fri' }));

    expect(onSave).toHaveBeenCalledTimes(4);
    expect(screen.getByText('settings.delivery.summary.incomplete')).toBeInTheDocument();
  });

  it('says when the schedule did not save', async () => {
    render(<Harness onSave={vi.fn().mockResolvedValue(false)} />);
    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.change' }));

    await userEvent.click(frequencyButton(/freq3Name/));

    expect(await screen.findByText('settings.autosave.error')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'settings.autosave.retry' })).toBeInTheDocument();
  });

  it('turns batching back on with the days and times the user had', async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(<Harness onSave={onSave} initial={{ ...TWICE_DAILY, isEnabled: false }} />);

    expect(screen.getByText('settings.delivery.summary.alwaysOn')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'settings.delivery.turnOn' }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ isEnabled: true, deliveryTimes: TWICE_DAILY.deliveryTimes }))
    );
    expect(frequencyButton(/freq2Name/)).toHaveAttribute('aria-pressed', 'true');
  });

  describe('turning batching off', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: false });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    const openEditor = () => fireEvent.click(screen.getByRole('button', { name: 'settings.delivery.change' }));

    it('warns that it is not recommended', () => {
      render(<Harness onSave={vi.fn().mockResolvedValue(true)} />);
      openEditor();

      expect(turnOffButton()).toHaveAccessibleDescription('settings.delivery.turnOff.warning');
    });

    it('does nothing when released before the hold completes', () => {
      const onSave = vi.fn().mockResolvedValue(true);
      render(<Harness onSave={onSave} />);
      openEditor();

      fireEvent.pointerDown(turnOffButton());
      act(() => {
        vi.advanceTimersByTime(TURN_OFF_BATCHING_HOLD_MS - HOLD_SHORT_MS);
      });
      fireEvent.pointerUp(turnOffButton());
      act(() => {
        vi.advanceTimersByTime(TURN_OFF_BATCHING_HOLD_MS);
      });

      expect(onSave).not.toHaveBeenCalled();
      expect(screen.queryByText('settings.delivery.summary.alwaysOn')).not.toBeInTheDocument();
    });

    it('turns batching off after a five-second pointer hold', async () => {
      const onSave = vi.fn().mockResolvedValue(true);
      render(<Harness onSave={onSave} />);
      openEditor();

      fireEvent.pointerDown(turnOffButton());
      act(() => {
        vi.advanceTimersByTime(TURN_OFF_BATCHING_HOLD_MS + HOLD_SHORT_MS);
      });

      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ isEnabled: false, deliveryTimes: TWICE_DAILY.deliveryTimes }));
      expect(screen.getByText('settings.delivery.summary.alwaysOn')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'settings.delivery.turnOn' })).toBeInTheDocument();
    });

    it('works by holding Space', () => {
      const onSave = vi.fn().mockResolvedValue(true);
      render(<Harness onSave={onSave} />);
      openEditor();

      fireEvent.keyDown(turnOffButton(), { key: ' ' });
      act(() => {
        vi.advanceTimersByTime(TURN_OFF_BATCHING_HOLD_MS + HOLD_SHORT_MS);
      });

      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ isEnabled: false }));
    });
  });
});
