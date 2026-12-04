import { Test, TestingModule } from "@nestjs/testing";

import { EmailProviderRequiredGuard } from "../auth/email-provider-required.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SENT_EMAILS } from "../constants/sent-emails.constants";
import { AuthenticatedRequest } from "../types/common";
import { EmailSentController } from "./email-sent.controller";
import { EmailSentService } from "./email-sent.service";

const CALLER_ID = "user-caller";

function requestFrom(userId: string): AuthenticatedRequest {
  return { user: { userId } } as unknown as AuthenticatedRequest;
}

describe("EmailSentController", () => {
  let controller: EmailSentController;
  const emailSentService = { getSentEmails: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    emailSentService.getSentEmails.mockResolvedValue({
      emails: [],
      hasMore: false,
    });
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmailSentController],
      providers: [{ provide: EmailSentService, useValue: emailSentService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(EmailProviderRequiredGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(EmailSentController);
  });

  it("scopes the list to the authenticated user, ignoring any userId in the query", async () => {
    const query = { userId: "someone-else" } as unknown as Parameters<
      EmailSentController["getSentEmails"]
    >[1];

    await controller.getSentEmails(requestFrom(CALLER_ID), query);

    expect(emailSentService.getSentEmails).toHaveBeenCalledWith(CALLER_ID, {
      limit: SENT_EMAILS.DEFAULT_PAGE_SIZE,
      offset: 0,
    });
  });

  it("passes a valid limit and offset through", async () => {
    await controller.getSentEmails(requestFrom(CALLER_ID), {
      limit: "20",
      offset: "40",
    });

    expect(emailSentService.getSentEmails).toHaveBeenCalledWith(CALLER_ID, {
      limit: 20,
      offset: 40,
    });
  });

  it("clamps an oversized limit and falls back on junk values", async () => {
    await controller.getSentEmails(requestFrom(CALLER_ID), {
      limit: "100000",
      offset: "-5",
    });
    await controller.getSentEmails(requestFrom(CALLER_ID), {
      limit: "abc",
      offset: "xyz",
    });

    expect(emailSentService.getSentEmails).toHaveBeenNthCalledWith(
      1,
      CALLER_ID,
      {
        limit: SENT_EMAILS.MAX_PAGE_SIZE,
        offset: 0,
      },
    );
    expect(emailSentService.getSentEmails).toHaveBeenNthCalledWith(
      2,
      CALLER_ID,
      {
        limit: SENT_EMAILS.DEFAULT_PAGE_SIZE,
        offset: 0,
      },
    );
  });
});
