import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import axios from 'axios';

import BookingPage from './BookingPage';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

let mockSignedInUserId: string | undefined;
vi.mock('contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockSignedInUserId ? { id: mockSignedInUserId } : null }),
}));

const turnedOffError = { response: { status: 404, data: { error: 'BOOKING_PAGE_DISABLED' } } };

const renderBookingPage = () =>
  render(
    <MemoryRouter initialEntries={['/book/host-1']}>
      <Routes>
        <Route path="/book/:userId" element={<BookingPage />} />
      </Routes>
    </MemoryRouter>
  );

describe('BookingPage when the host turned the booking page off', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSignedInUserId = undefined;
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.get.mockRejectedValue(turnedOffError);
  });

  it('tells a visitor the page is off and to contact the host', async () => {
    renderBookingPage();

    expect(await screen.findByText('booking.turnedOff.headline')).toBeInTheDocument();
    expect(screen.getByText('booking.turnedOff.guestDetail')).toBeInTheDocument();
  });

  it('tells the host where to turn it back on', async () => {
    mockSignedInUserId = 'host-1';

    renderBookingPage();

    expect(await screen.findByText('booking.turnedOff.hostDetail')).toBeInTheDocument();
  });

  it('still shows the generic error for other failures', async () => {
    mockedAxios.get.mockRejectedValue({ response: { status: 503, data: { message: 'down' } } });

    renderBookingPage();

    expect(await screen.findByText('booking.error.headline')).toBeInTheDocument();
    expect(screen.queryByText('booking.turnedOff.headline')).not.toBeInTheDocument();
  });
});
