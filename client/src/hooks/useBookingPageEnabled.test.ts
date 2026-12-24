import { renderHook, waitFor } from '@testing-library/react';
import axios from 'axios';

import { useBookingPageEnabled } from './useBookingPageEnabled';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('useBookingPageEnabled', () => {
  it('reports a booking page the user turned off', async () => {
    mockedAxios.get.mockResolvedValue({ data: { bookingPageEnabled: false } });

    const { result } = renderHook(() => useBookingPageEnabled());

    await waitFor(() => expect(result.current).toBe(false));
  });

  it('counts the page as on if the preferences cannot be loaded', async () => {
    mockedAxios.get.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useBookingPageEnabled());

    await waitFor(() => expect(mockedAxios.get).toHaveBeenCalled());
    expect(result.current).toBe(true);
  });
});
