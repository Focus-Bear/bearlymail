import { ServiceUnavailableException } from "@nestjs/common";
import type { Request } from "express";

import { BookingPageDisabledException } from "./booking-page-disabled.exception";
import { CalendarService } from "./calendar.service";
import { PublicCalendarController } from "./public-calendar.controller";

function controllerWhereSlotsFailWith(error: Error) {
  const calendarService = {
    getAvailableSlotsWithTimezone: jest.fn().mockRejectedValue(error),
    isSameBookingHost: jest.fn().mockResolvedValue(false),
  };
  return new PublicCalendarController(
    calendarService as unknown as CalendarService,
  );
}

const visitorRequest = { query: {} } as unknown as Request;

describe("PublicCalendarController.getPublicSlots", () => {
  it("tells the visitor the booking page is off, not that the calendar is down", async () => {
    const controller = controllerWhereSlotsFailWith(
      new BookingPageDisabledException(),
    );

    await expect(
      controller.getPublicSlots("user-1", visitorRequest),
    ).rejects.toBeInstanceOf(BookingPageDisabledException);
  });

  it("still hides other calendar errors behind a generic message", async () => {
    const controller = controllerWhereSlotsFailWith(
      new Error("Failed to fetch calendar data"),
    );

    await expect(
      controller.getPublicSlots("user-1", visitorRequest),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
