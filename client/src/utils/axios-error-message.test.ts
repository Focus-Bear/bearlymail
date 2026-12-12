import axios from 'axios';

import { getAxiosResponseErrorMessage, isBookingPageTurnedOff } from './axios-error-message';

describe('getAxiosResponseErrorMessage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns undefined for non-axios errors', () => {
    expect(getAxiosResponseErrorMessage(new Error('x'))).toBeUndefined();
  });

  it('reads string message from Nest-style body', () => {
    vi.spyOn(axios, 'isAxiosError').mockReturnValue(true);
    const err = { response: { data: { message: 'Google Calendar not connected' } } };
    expect(getAxiosResponseErrorMessage(err)).toBe('Google Calendar not connected');
  });

  it('joins string[] message from validation errors', () => {
    vi.spyOn(axios, 'isAxiosError').mockReturnValue(true);
    const err = { response: { data: { message: ['a', 'b'] } } };
    expect(getAxiosResponseErrorMessage(err)).toBe('a, b');
  });

  it('spots a booking page the host turned off', () => {
    vi.spyOn(axios, 'isAxiosError').mockReturnValue(true);
    expect(isBookingPageTurnedOff({ response: { data: { error: 'BOOKING_PAGE_DISABLED' } } })).toBe(true);
    expect(isBookingPageTurnedOff({ response: { data: { error: 'Not Found' } } })).toBe(false);
  });

  it('does not treat other errors as a turned-off page', () => {
    expect(isBookingPageTurnedOff(new Error('x'))).toBe(false);
  });
});
