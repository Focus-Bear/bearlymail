import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { ERROR_MESSAGES } from "../constants/error-messages";
import { Email } from "../database/entities/email.entity";
import type { EmailLookup } from "../emails/email-lookup.types";
import { EmailsService } from "../emails/emails.service";
import {
  StoredPhishingVerdict,
  toStoredPhishingVerdict,
} from "./phishing-detection.service";
import { SummarizationService } from "./summarization.service";

/**
 * Checks emails for phishing on demand: emails summarised before the verdict
 * was stored read "Not checked yet" until something runs the check again.
 */
@Injectable()
export class PhishingCheckService {
  constructor(
    @Inject(EmailsService) private readonly emailsService: EmailLookup,
    @InjectRepository(Email)
    private readonly emailRepository: Repository<Email>,
    private readonly summarizationService: SummarizationService,
  ) {}

  /**
   * Runs the phishing check for one email and stores the verdict on it.
   * Returns the stored columns, or null when the check gave no verdict
   * (nothing is stored, so it can be tried again).
   */
  async checkAndStore(
    userId: string,
    emailId: string,
  ): Promise<StoredPhishingVerdict | null> {
    const email = await this.emailsService.getEmailById(userId, emailId);
    if (!email) {
      throw new NotFoundException(ERROR_MESSAGES.EMAIL_NOT_FOUND);
    }
    const result = await this.summarizationService.checkEmailForPhishing(
      userId,
      email,
    );
    if (result.phishingVerdictMissing) {
      return null;
    }
    const columns = toStoredPhishingVerdict(result.phishingSignal);
    await this.emailRepository.update({ id: email.id, userId }, columns);
    return columns;
  }
}
