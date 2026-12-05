import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { GMAIL_LABELS } from "../constants/email-labels";
import { SENT_EMAILS } from "../constants/sent-emails.constants";
import { Email } from "../database/entities/email.entity";
import { EncryptionHelper } from "../encryption/encryption.helper";
import { UsersService } from "../users/users.service";
import { extractEmailAddress } from "../utils/email-address.utils";
import { computeEmailHmac } from "../utils/hmac-email";
import { EmailStatusService } from "./email-status.service";

export interface SentEmailItem {
  id: string;
  threadId: string;
  to: string;
  subject: string;
  snippet: string;
  sentAt: Date;
}

export interface SentEmailsPage {
  emails: SentEmailItem[];
  hasMore: boolean;
}

export interface SentEmailsPaging {
  limit: number;
  offset: number;
}

const WHITESPACE_RUN = /\s+/g;

function buildSnippet(email: Pick<Email, "summary" | "body">): string {
  const text = (email.summary || email.body || "")
    .replace(WHITESPACE_RUN, " ")
    .trim();
  return text.slice(0, SENT_EMAILS.SNIPPET_LENGTH);
}

function toSentEmailItem(email: Email): SentEmailItem {
  return {
    id: email.id,
    threadId: email.threadId,
    to: email.to ?? "",
    subject: email.subject ?? "",
    snippet: buildSnippet(email),
    sentAt: email.receivedAt,
  };
}

/** A draft stored by an older sync shares the sender address but was never sent. */
function isDraft(email: Email): boolean {
  return (
    Array.isArray(email.labels) && email.labels.includes(GMAIL_LABELS.DRAFT)
  );
}

/**
 * Lists the messages the signed-in user sent, newest first, from the mail the
 * sync already stores (Gmail syncs `in:sent` alongside the inbox). A message is
 * the user's when its sender HMAC matches one of their own addresses — the login
 * address or any connected mailbox — because `from` itself is encrypted.
 */
@Injectable()
export class EmailSentService {
  constructor(
    @InjectRepository(Email)
    private readonly emailRepository: Repository<Email>,
    private readonly usersService: UsersService,
    private readonly emailStatusService: EmailStatusService,
  ) {}

  async getSentEmails(
    userId: string,
    paging: SentEmailsPaging,
  ): Promise<SentEmailsPage> {
    const senderHmacs = await this.getOwnAddressHmacs(userId);
    if (senderHmacs.length === 0) {
      return { emails: [], hasMore: false };
    }

    // One extra row tells us whether another page exists without a COUNT query.
    const rows = await this.emailRepository
      .createQueryBuilder("email")
      .select([
        "email.id",
        "email.threadId",
        "email.to",
        "email.subject",
        "email.summary",
        "email.body",
        "email.labels",
        "email.receivedAt",
      ])
      .where("email.userId = :userId", { userId })
      .andWhere("email.senderEmailHmac IN (:...senderHmacs)", { senderHmacs })
      .andWhere("email.sentByAutoResponder = false")
      .orderBy("email.receivedAt", "DESC")
      .addOrderBy("email.id", "DESC")
      .skip(paging.offset)
      .take(paging.limit + 1)
      .getMany();

    const hasMore = rows.length > paging.limit;
    const emails = rows
      .slice(0, paging.limit)
      .filter((email) => !isDraft(email))
      .map(toSentEmailItem);
    return { emails, hasMore };
  }

  private async getOwnAddressHmacs(userId: string): Promise<string[]> {
    const [user, accounts] = await Promise.all([
      this.usersService.findOneForAuth(userId),
      this.emailStatusService.getConnectedAccounts(userId),
    ]);
    const addresses = [
      user?.email ? EncryptionHelper.tryDecrypt(user.email) : "",
      ...accounts.map((account) => account.email),
    ];
    const hmacs = addresses
      .map((address) => computeEmailHmac(extractEmailAddress(address)))
      .filter((hmac) => hmac.length > 0);
    return [...new Set(hmacs)];
  }
}
