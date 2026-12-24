import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { PgBoss } from "pg-boss";
import { Repository } from "typeorm";

import { INJECT_TOKENS } from "../constants/inject-tokens";
import { JOB_NAMES } from "../constants/job-names";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { getJobPriority } from "../queue/job-priorities";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";

const BACKLOG_LIMIT = 200;

@Injectable()
export class EmailBacklogService {
  private readonly logger = new Logger(EmailBacklogService.name);

  constructor(
    @Inject(INJECT_TOKENS.PG_BOSS) private readonly boss: PgBoss,
    @InjectRepository(EmailThread)
    private readonly threadRepository: Repository<EmailThread>,
    @InjectRepository(Email)
    private readonly emailRepository: Repository<Email>,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Catches up deferred threads (user was inactive, or the org was over its AI
   * volume limit) with a priority batch and a summary each. Does nothing while
   * the org is still over the limit, so a thread gets all its AI processing or
   * none of it; the next login after the cycle resets or the plan is upgraded
   * runs it.
   */
  async queueBacklogProcessing(
    userId: string,
  ): Promise<{ threadCount: number }> {
    const capacity = await this.subscriptionsService.checkAiCapacity(userId);
    if (!capacity.allowed) {
      return { threadCount: 0 };
    }

    const deferredThreads = await this.threadRepository.find({
      where: { userId, aiProcessingDeferred: true },
      select: {
        id: true,
      },
      order: { updatedAt: "DESC" },
      take: BACKLOG_LIMIT,
    });

    if (deferredThreads.length === 0) {
      return { threadCount: 0 };
    }

    const latestEmailByThread = await this.findLatestEmailIds(
      deferredThreads.map((thread) => thread.id),
    );

    if (latestEmailByThread.size > 0) {
      await this.queueBacklogPriorityBatch(userId, [
        ...latestEmailByThread.values(),
      ]);
    }
    await Promise.all(
      [...latestEmailByThread].map(([threadId, emailId]) =>
        this.queueBacklogSummary(userId, threadId, emailId),
      ),
    );

    this.logger.log(
      `Queued backlog processing for user ${userId}: ${deferredThreads.length} deferred threads`,
    );

    return { threadCount: deferredThreads.length };
  }

  /** The newest email id per thread, in one query (no N+1). */
  private async findLatestEmailIds(
    threadIds: string[],
  ): Promise<Map<string, string>> {
    const latestEmailRows = await this.emailRepository
      .createQueryBuilder("e")
      .select("e.id", "id")
      .addSelect("e.emailThreadId", "threadId")
      .where("e.emailThreadId IN (:...threadIds)", { threadIds })
      .andWhere(
        // Identifiers in this raw subquery must be double-quoted: Postgres folds
        // unquoted identifiers to lowercase, so `e2.receivedAt` would become
        // `e2.receivedat` (which doesn't exist) and throw at runtime.
        'e."receivedAt" = (SELECT MAX(e2."receivedAt") FROM emails e2 WHERE e2."emailThreadId" = e."emailThreadId")',
      )
      .getRawMany<{ id: string; threadId: string }>();
    return new Map(latestEmailRows.map((row) => [row.threadId, row.id]));
  }

  /** The batch job takes email ids: thread ids crashed it, so the backlog never got priority. */
  private async queueBacklogPriorityBatch(
    userId: string,
    emailIds: string[],
  ): Promise<void> {
    await this.boss
      .send(
        JOB_NAMES.REFINE_PRIORITY_BATCH,
        { userId, emailIds },
        {
          priority: getJobPriority(JOB_NAMES.REFINE_PRIORITY_BATCH, false),
          singletonKey: `backlog-priority-${userId}`,
        },
      )
      .catch((err) =>
        this.logger.error(
          `Failed to queue backlog priority batch for user ${userId}:`,
          err,
        ),
      );
  }

  private async queueBacklogSummary(
    userId: string,
    threadId: string,
    emailId: string,
  ): Promise<void> {
    await this.boss
      .send(
        JOB_NAMES.GENERATE_SUMMARY,
        { userId, emailId, threadId, isBacklogProcessing: true },
        {
          priority: getJobPriority(
            JOB_NAMES.GENERATE_SUMMARY_BACKGROUND,
            false,
          ),
          singletonKey: `backlog-summary-${threadId}`,
        },
      )
      .catch((err) =>
        this.logger.error(
          `Failed to queue backlog summary for thread ${threadId}:`,
          err,
        ),
      );
  }

  async getBacklogProgress(userId: string): Promise<{
    remaining: number;
    isProcessing: boolean;
  }> {
    const remaining = await this.threadRepository.count({
      where: { userId, aiProcessingDeferred: true },
    });

    return {
      remaining,
      isProcessing: remaining > 0,
    };
  }
}
