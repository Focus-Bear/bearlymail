import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { PgBoss } from "pg-boss";

import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import { UserEncryptionService } from "../encryption/user-encryption.service";
import { registerWorker } from "../queue/register-worker";
import { FaqDraftService } from "./faq-draft.service";

interface FaqDraftJobData {
  userId: string;
  emailThreadId: string;
}

/** Worker for `faq-draft` jobs, queued for each new email (see EmailLifecycleService). */
@Injectable()
export class FaqDraftProcessor implements OnModuleInit {
  private readonly logger = new Logger(FaqDraftProcessor.name);

  constructor(
    @Inject(INJECT_TOKENS.PG_BOSS) private boss: PgBoss,
    private faqDraftService: FaqDraftService,
    private readonly userEncryptionService: UserEncryptionService,
  ) {}

  async onModuleInit() {
    await registerWorker(this.boss, JOB_NAMES.FAQ_DRAFT, async (job) => {
      const { userId, emailThreadId } = job.data as FaqDraftJobData;
      // Reads encrypted mail and Q&A and writes an encrypted draft, all under
      // the user's own key.
      const outcome = await this.userEncryptionService.withUserKey(userId, () =>
        this.faqDraftService.draftFromFaq(userId, emailThreadId),
      );
      if ("reason" in outcome) {
        this.logger.log(
          `No Q&A draft for thread ${emailThreadId}: ${outcome.reason}`,
        );
        return outcome;
      }
      this.logger.log(
        `Q&A draft saved for thread ${emailThreadId} (confidence ${outcome.confidence})`,
      );
      // The matched question is user data; job results are stored in plain text.
      return { drafted: true };
    });
    this.logger.log("Q&A draft processor registered");
  }
}
