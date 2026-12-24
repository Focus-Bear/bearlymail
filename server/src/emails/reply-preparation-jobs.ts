import type { Logger } from "@nestjs/common";
import type { PgBoss } from "pg-boss";

import { JOB_NAMES } from "../constants/job-names";
import { SECONDS } from "../constants/time-constants";
import {
  autoResponderJobKey,
  dedupeJobOptions,
  faqDraftJobKey,
  JOB_DEDUPE_WINDOW_SECONDS,
} from "../queue/job-dedupe";
import { getJobPriority } from "../queue/job-priorities";

const REPLY_JOB_RETRY_LIMIT = 2;
const REPLY_JOB_RETRY_DELAY_SECONDS = 30;

interface ReplyPreparationJob {
  name: string;
  key: string;
  dedupeWindowSeconds: number;
  label: string;
}

/**
 * The jobs that may prepare a reply to a new email: the auto-responder (when
 * the user turned it on) and a draft from an approved Q&A (for everyone; the
 * job decides whether the email is a routine question from a person).
 * Fire-and-forget: a failed enqueue is logged and never fails the sync.
 */
export function queueReplyPreparationJobs(
  boss: PgBoss,
  logger: Logger,
  email: { id: string; userId: string; emailThreadId: string },
): void {
  const jobs: ReplyPreparationJob[] = [
    {
      name: JOB_NAMES.AUTO_RESPONDER,
      key: autoResponderJobKey(email.emailThreadId),
      dedupeWindowSeconds: JOB_DEDUPE_WINDOW_SECONDS.AUTO_RESPONDER,
      label: "auto-responder",
    },
    {
      name: JOB_NAMES.FAQ_DRAFT,
      key: faqDraftJobKey(email.emailThreadId),
      dedupeWindowSeconds: JOB_DEDUPE_WINDOW_SECONDS.FAQ_DRAFT,
      label: "Q&A draft",
    },
  ];
  for (const job of jobs) {
    boss
      .send(
        job.name,
        { userId: email.userId, emailThreadId: email.emailThreadId },
        {
          priority: getJobPriority(job.name),
          retryLimit: REPLY_JOB_RETRY_LIMIT,
          retryDelay: REPLY_JOB_RETRY_DELAY_SECONDS,
          expireInSeconds: SECONDS.HOUR,
          ...dedupeJobOptions(job.key, job.dedupeWindowSeconds),
        },
      )
      .then((jobId) => {
        if (jobId) {
          logger.debug(
            `Queued ${job.label} job ${jobId} for thread ${email.emailThreadId}`,
          );
        }
      })
      .catch((err) =>
        logger.error(
          `Failed to queue ${job.label} job for email ${email.id}:`,
          err,
        ),
      );
  }
}
