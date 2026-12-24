import { NotFoundException } from "@nestjs/common";

import { BOOKING_PAGE_DISABLED } from "../constants/booking-constants";

/**
 * Thrown by the public booking endpoints when the host has turned their
 * booking page off. Carries the BOOKING_PAGE_DISABLED code so the booking and
 * reschedule pages can say so instead of showing a generic error.
 */
export class BookingPageDisabledException extends NotFoundException {
  constructor() {
    super({
      statusCode: 404,
      error: BOOKING_PAGE_DISABLED,
      message: "This booking page is turned off",
    });
  }
}
