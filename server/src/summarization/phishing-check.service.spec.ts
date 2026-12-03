import { NotFoundException } from "@nestjs/common";
import { Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import type { EmailLookup } from "../emails/email-lookup.types";
import { PhishingCheckService } from "./phishing-check.service";
import { SummarizationService } from "./summarization.service";

const USER_ID = "user-1";
const EMAIL = { id: "email-1", subject: "PR merged" } as Email;

describe("PhishingCheckService", () => {
  let emailsService: { getEmailById: jest.Mock };
  let emailRepository: { update: jest.Mock };
  let summarizationService: { checkEmailForPhishing: jest.Mock };
  let service: PhishingCheckService;

  beforeEach(() => {
    emailsService = { getEmailById: jest.fn().mockResolvedValue(EMAIL) };
    emailRepository = { update: jest.fn().mockResolvedValue({}) };
    summarizationService = { checkEmailForPhishing: jest.fn() };
    service = new PhishingCheckService(
      emailsService as unknown as EmailLookup,
      emailRepository as unknown as Repository<Email>,
      summarizationService as unknown as SummarizationService,
    );
  });

  it("stores the verdict and marks the email checked", async () => {
    summarizationService.checkEmailForPhishing.mockResolvedValue({
      phishingSignal: null,
      phishingVerdictMissing: false,
    });

    const stored = await service.checkAndStore(USER_ID, EMAIL.id);

    expect(stored).toEqual({
      phishingConfidence: null,
      phishingReason: null,
      phishingCheckedAt: expect.any(Date),
    });
    expect(emailRepository.update).toHaveBeenCalledWith(
      { id: EMAIL.id, userId: USER_ID },
      stored,
    );
  });

  it("stores a warning the check found", async () => {
    summarizationService.checkEmailForPhishing.mockResolvedValue({
      phishingSignal: { confidence: "medium", reason: "Lookalike domain" },
      phishingVerdictMissing: false,
    });

    expect(await service.checkAndStore(USER_ID, EMAIL.id)).toMatchObject({
      phishingConfidence: "medium",
      phishingReason: "Lookalike domain",
    });
  });

  it("stores nothing when the check gave no verdict, so it can be tried again", async () => {
    summarizationService.checkEmailForPhishing.mockResolvedValue({
      phishingSignal: null,
      phishingVerdictMissing: true,
    });

    expect(await service.checkAndStore(USER_ID, EMAIL.id)).toBeNull();
    expect(emailRepository.update).not.toHaveBeenCalled();
  });

  it("404s for an email that isn't the user's", async () => {
    emailsService.getEmailById.mockResolvedValue(null);

    await expect(
      service.checkAndStore(USER_ID, "other"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
