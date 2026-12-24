import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, MoreThanOrEqual, Repository } from "typeorm";

import { GMAIL_LABELS } from "../constants/email-labels";
import { QA_EXTRACTION } from "../constants/llm-constants";
import { DISPLAY_CONSTANTS } from "../constants/service-constants";
import { MILLISECONDS } from "../constants/time-constants";
import { AutoResponseLog } from "../database/entities/auto-response-log.entity";
import { DismissedQa } from "../database/entities/dismissed-qa.entity";
import { Email } from "../database/entities/email.entity";
import {
  ContextKey,
  Source,
  UserContext,
} from "../database/entities/user-context.entity";
import {
  decryptEmailEntityForApi,
  decryptUserContextEntityForApi,
} from "../encryption/entity-api-decrypt.util";
import { LLMService } from "../llm/llm.service";
import { extractEmailAddress } from "../utils/email-address.utils";
import { computeEmailHmac } from "../utils/hmac-email";
import { writeAnalysisLog } from "./context-analysis-logger";
import { SentEmailData } from "./context-gmail-data.service";
import { ContextPiiRedactionService } from "./context-pii-redaction.service";
import {
  buildQaCandidatePairs,
  countDistinctAskers,
  formatQaPairsForPrompt,
  type QaCandidatePair,
  type QaInboundMessage,
  type QaSentReply,
  type VerifiedFaq,
  verifyQaClusters,
} from "./qa-candidates.helpers";
import { formatQaValue, parseQaValue } from "./qa-value.helpers";

/**
 * Learns FAQs from the user's mail: the questions different people keep asking
 * and how the user answers them. Each of the user's replies is paired with the
 * message it answered, so the model sees the real question instead of guessing
 * it from the answer. Replies come from the last few months of stored sent
 * mail as well as the provider's latest sends, because a routine request often
 * comes only once every week or two. Machine mail and one-offs are dropped,
 * and the model's proposals pass a quality gate before anything is saved for
 * review.
 */
@Injectable()
export class ContextQaExtractionService {
  private readonly logger = new Logger(ContextQaExtractionService.name);

  constructor(
    @InjectRepository(UserContext)
    private contextRepository: Repository<UserContext>,
    @InjectRepository(Email)
    private emailRepository: Repository<Email>,
    @InjectRepository(AutoResponseLog)
    private autoResponseLogRepository: Repository<AutoResponseLog>,
    @InjectRepository(DismissedQa)
    private dismissedQaRepository: Repository<DismissedQa>,
    private llmService: LLMService,
    private piiRedactionService: ContextPiiRedactionService,
  ) {}

  /**
   * Extracts recurring Q&A pairs from the user's sent replies (the provider's
   * latest sends plus stored ones) and saves them as UNAPPROVED suggestions.
   */
  async extractQAndAFromSentEmails(
    userId: string,
    sentEmailsData: SentEmailData[],
    userEmail: string,
  ): Promise<void> {
    try {
      const userAddresses = collectUserAddresses(sentEmailsData, userEmail);
      const sentReplies = mergeSentReplies(
        sentEmailsData,
        await this.loadStoredSentReplies(userId, userAddresses),
      );
      if (sentReplies.length === 0) {
        this.logger.log(
          "[CONTEXT-ANALYSIS-QA] No sent emails found for Q&A extraction",
        );
        return;
      }
      const pairs = await this.loadCandidatePairs(
        userId,
        sentReplies,
        userAddresses,
      );
      const askerCount = countDistinctAskers(pairs);
      this.logger.log(
        `[CONTEXT-ANALYSIS-QA] ${pairs.length} question/reply pairs from ${askerCount} people in ${sentReplies.length} sent emails`,
      );
      // Too few people asked anything for a question to recur: skip the LLM call.
      if (askerCount < QA_EXTRACTION.MIN_DISTINCT_ASKERS) return;

      const clusters = await this.llmService.extractQAndA(
        formatQaPairsForPrompt(pairs),
        userId,
      );
      const faqs = verifyQaClusters(clusters, pairs);
      this.logger.log(
        `[CONTEXT-ANALYSIS-QA] ${faqs.length} of ${clusters.length} proposed FAQs passed the quality check`,
      );
      if (faqs.length === 0) return;

      await this.deduplicateAndSaveQAs(userId, faqs, {
        existingQAs: await this.findExistingQAs(userId),
        dismissedQuestions: await this.findDismissedQuestions(userId),
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `[CONTEXT-ANALYSIS-QA] Error extracting Q&A from replies: ${errorMessage}`,
      );
      writeAnalysisLog(`[QA] Error extracting Q&A: ${errorMessage}`, "error");
      throw error;
    }
  }

  /**
   * The user's own sent mail from the last few months, as the sync stored it
   * (`from` is encrypted, so the user's messages are found by sender HMAC).
   */
  private async loadStoredSentReplies(
    userId: string,
    userAddresses: Set<string>,
  ): Promise<StoredSentReply[]> {
    const senderHmacs = [...userAddresses]
      .map(computeEmailHmac)
      .filter((hmac) => hmac.length > 0);
    if (senderHmacs.length === 0) return [];

    const since = new Date(
      Date.now() - QA_EXTRACTION.STORED_REPLY_LOOKBACK_DAYS * MILLISECONDS.DAY,
    );
    const sentEmails = await this.emailRepository.find({
      select: {
        messageId: true,
        threadId: true,
        subject: true,
        body: true,
        htmlBody: true,
        labels: true,
        receivedAt: true,
      },
      where: {
        userId,
        senderEmailHmac: In(senderHmacs),
        sentByAutoResponder: false,
        receivedAt: MoreThanOrEqual(since),
      },
      order: { receivedAt: "DESC" },
      take: QA_EXTRACTION.MAX_STORED_REPLIES,
    });
    for (const email of sentEmails) {
      decryptEmailEntityForApi(email);
    }
    return sentEmails
      .filter((email) => !email.labels?.includes(GMAIL_LABELS.DRAFT))
      .map((email) => ({
        messageId: email.messageId,
        threadId: email.threadId,
        subject: email.subject,
        body: email.body,
        htmlBody: email.htmlBody ?? undefined,
        receivedAt: email.receivedAt,
      }));
  }

  /** Pairs each sent reply with the synced message it answered. */
  private async loadCandidatePairs(
    userId: string,
    sentReplies: QaSentReply[],
    userAddresses: Set<string>,
  ): Promise<QaCandidatePair[]> {
    const threadIds = [
      ...new Set(sentReplies.map((reply) => reply.threadId)),
    ].filter(Boolean);
    if (threadIds.length === 0) return [];

    const inboundEmails = await this.emailRepository.find({
      where: { userId, threadId: In(threadIds) },
    });
    for (const email of inboundEmails) {
      decryptEmailEntityForApi(email);
    }

    return buildQaCandidatePairs({
      sentReplies,
      inboundMessages: inboundEmails.map(toInboundMessage),
      userAddresses,
      automatedReplyThreadIds: await this.findAutoRepliedThreadIds(
        userId,
        inboundEmails,
      ),
    });
  }

  /** Provider thread ids of threads the auto-responder has replied in. */
  private async findAutoRepliedThreadIds(
    userId: string,
    inboundEmails: Email[],
  ): Promise<Set<string>> {
    const threadIdByEmailThreadId = new Map(
      inboundEmails
        .filter((email) => Boolean(email.emailThreadId))
        .map((email) => [email.emailThreadId, email.threadId]),
    );
    if (threadIdByEmailThreadId.size === 0) return new Set();

    const logs = await this.autoResponseLogRepository.find({
      select: { emailThreadId: true },
      where: { userId, emailThreadId: In([...threadIdByEmailThreadId.keys()]) },
    });
    return new Set(
      logs
        .map((log) => threadIdByEmailThreadId.get(log.emailThreadId ?? ""))
        .filter((threadId): threadId is string => Boolean(threadId)),
    );
  }

  private async findExistingQAs(userId: string): Promise<UserContext[]> {
    // Use repository.find() (not createQueryBuilder) to ensure TypeORM
    // column transformers run correctly and decrypt contextValue/explanation.
    const existingQAs = await this.contextRepository.find({
      where: { userId, contextKey: ContextKey.Q_AND_A },
    });
    // Belt-and-suspenders: force-decrypt in case of hydration edge cases.
    for (const qa of existingQAs) {
      decryptUserContextEntityForApi(qa);
    }
    return existingQAs;
  }

  /** Questions of suggestions the user dismissed, lower-cased. */
  private async findDismissedQuestions(userId: string): Promise<string[]> {
    const dismissed = await this.dismissedQaRepository.find({
      select: { question: true },
      where: { userId },
    });
    return dismissed.map((row) => row.question.toLowerCase().trim());
  }

  /**
   * Saves the FAQs that are not already stored and were not dismissed before.
   * A dismissed question counts as existing, so learning never suggests it
   * again however often people keep asking.
   */
  private async deduplicateAndSaveQAs(
    userId: string,
    faqs: VerifiedFaq[],
    known: { existingQAs: UserContext[]; dismissedQuestions: string[] },
  ): Promise<void> {
    const { existingQAs, dismissedQuestions } = known;
    const existingQuestions = new Set<string>(dismissedQuestions);
    const existingAnswers = new Set<string>();
    for (const existingQA of existingQAs) {
      const qa = parseQaValue(existingQA.contextValue);
      if (qa) {
        existingQuestions.add(qa.question.toLowerCase());
        existingAnswers.add(qa.answer.toLowerCase());
      }
    }

    const seenQuestions = new Set<string>();
    const seenAnswers = new Set<string>();

    for (const qa of faqs) {
      const normalizedQuestion = qa.question.toLowerCase().trim();
      const normalizedAnswer = qa.answer.toLowerCase().trim();
      if (
        this.isQADuplicate({
          normalizedQuestion,
          normalizedAnswer,
          seenQuestions,
          seenAnswers,
          existingQuestions,
          existingAnswers,
        })
      ) {
        this.logger.log(
          `[CONTEXT-ANALYSIS] Skipping duplicate Q&A: ${qa.question.substring(0, DISPLAY_CONSTANTS.LOG_PREVIEW_LENGTH)}...`,
        );
        continue;
      }
      seenQuestions.add(normalizedQuestion);
      seenAnswers.add(normalizedAnswer);
      // Find matching existing entity (already decrypted) so saveQAPair can
      // update it without a broken findOne on an encrypted column.
      const matchedExisting = existingQAs.find((existing) => {
        const parsed = parseQaValue(existing.contextValue);
        if (!parsed) return false;
        return (
          parsed.question.toLowerCase() === normalizedQuestion &&
          parsed.answer.toLowerCase() === normalizedAnswer
        );
      });
      await this.saveQAPair(userId, qa, matchedExisting);
    }
  }

  private isQADuplicate(options: {
    normalizedQuestion: string;
    normalizedAnswer: string;
    seenQuestions: Set<string>;
    seenAnswers: Set<string>;
    existingQuestions: Set<string>;
    existingAnswers: Set<string>;
  }): boolean {
    const {
      normalizedQuestion,
      normalizedAnswer,
      seenQuestions,
      seenAnswers,
      existingQuestions,
      existingAnswers,
    } = options;
    const similar = (strA: string, strB: string) =>
      this.piiRedactionService.areContextValuesSimilar(strA, strB);
    return (
      [...seenQuestions].some((query) => similar(normalizedQuestion, query)) ||
      [...seenAnswers].some((itemA) => similar(normalizedAnswer, itemA)) ||
      [...existingQuestions].some((query) =>
        similar(normalizedQuestion, query),
      ) ||
      [...existingAnswers].some((itemA) => similar(normalizedAnswer, itemA))
    );
  }

  private async saveQAPair(
    userId: string,
    qa: VerifiedFaq,
    existingEntity?: UserContext,
  ): Promise<void> {
    const qaValue = formatQaValue(qa);
    const explanation = `Asked by ${qa.askerCount} different people in your recent emails`;
    // Do NOT use findOne({ where: { contextValue: qaValue } }) — AES-GCM uses
    // random IVs so the same plaintext produces different ciphertext each time,
    // meaning a WHERE comparison against the encrypted column always fails.
    // Instead, the caller passes the already-decrypted matching entity (if any).
    if (existingEntity) {
      existingEntity.lastModified = new Date();
      await this.contextRepository.save(existingEntity);
    } else {
      const context = this.contextRepository.create({
        userId,
        contextKey: ContextKey.Q_AND_A,
        contextValue: qaValue,
        source: Source.UNAPPROVED,
        explanation,
      });
      await this.contextRepository.save(context);
    }
    this.logger.log(
      `[CONTEXT-ANALYSIS] Added Q&A: ${qa.question.substring(0, DISPLAY_CONSTANTS.LOG_PREVIEW_LENGTH)}...`,
    );
  }
}

/** A sent message read from the database; `messageId` is the provider's id. */
interface StoredSentReply extends QaSentReply {
  messageId: string;
}

/**
 * The provider's latest sends plus the stored ones, each message once. A reply
 * sent moments ago may not be stored yet; an older one is only in the store.
 */
function mergeSentReplies(
  providerSent: SentEmailData[],
  stored: StoredSentReply[],
): QaSentReply[] {
  const providerIds = new Set(providerSent.map((email) => email.id));
  return [
    ...providerSent,
    ...stored.filter((reply) => !providerIds.has(reply.messageId)),
  ];
}

function toInboundMessage(email: Email): QaInboundMessage {
  return {
    threadId: email.threadId,
    from: email.from,
    subject: email.subject,
    body: email.body,
    htmlBody: email.htmlBody ?? undefined,
    receivedAt: email.receivedAt,
  };
}

/** The user's login address plus every address their Sent folder used (aliases). */
function collectUserAddresses(
  sentEmailsData: SentEmailData[],
  userEmail: string,
): Set<string> {
  return new Set(
    [userEmail, ...sentEmailsData.map((email) => email.from)]
      .map(extractEmailAddress)
      .filter(Boolean),
  );
}
