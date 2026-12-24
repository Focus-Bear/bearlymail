import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { REPLY_DRAFT_SOURCES } from "../constants/domain-types";
import { isKnownSender } from "../contacts/known-sender.helper";
import { Contact } from "../database/entities/contact.entity";
import { Email } from "../database/entities/email.entity";
import { ReplyDraft } from "../database/entities/reply-draft.entity";
import {
  AutoResponderConfig,
  AutoResponderDeliveryMode,
} from "./types/auto-responder.types";

export enum AutoResponseDelivery {
  SEND = "send",
  DRAFT = "draft",
}

/**
 * Decides whether a prepared auto-response may be sent without the user
 * seeing it first, and stores it as a reply draft when it may not.
 */
@Injectable()
export class AutoResponderDeliveryService {
  constructor(
    @InjectRepository(Contact)
    private contactRepository: Repository<Contact>,
    @InjectRepository(Email)
    private emailRepository: Repository<Email>,
    @InjectRepository(ReplyDraft)
    private replyDraftRepository: Repository<ReplyDraft>,
  ) {}

  /**
   * Automatic sending needs both the user's opt-in and a recipient the user
   * already knows; everything else becomes a draft for approval.
   */
  async chooseDelivery(
    config: AutoResponderConfig,
    userId: string,
    userEmail: string,
    recipient: string,
  ): Promise<AutoResponseDelivery> {
    if (
      config.deliveryMode !== AutoResponderDeliveryMode.AUTO_SEND_KNOWN_SENDERS
    ) {
      return AutoResponseDelivery.DRAFT;
    }
    const known = await this.isKnownSender(userId, userEmail, recipient);
    return known ? AutoResponseDelivery.SEND : AutoResponseDelivery.DRAFT;
  }

  /** See {@link isKnownSender}: in the user's contacts, or emailed by them before. */
  async isKnownSender(
    userId: string,
    userEmail: string,
    senderAddress: string,
  ): Promise<boolean> {
    return isKnownSender(
      {
        contactRepository: this.contactRepository,
        emailRepository: this.emailRepository,
      },
      userId,
      userEmail,
      senderAddress,
    );
  }

  /**
   * Saves the response as the thread's reply draft. Never overwrites a draft
   * the user already has on the thread; returns false in that case.
   */
  async saveDraft(
    userId: string,
    providerThreadId: string,
    recipient: string,
    htmlBody: string,
  ): Promise<boolean> {
    const existing = await this.replyDraftRepository.findOne({
      where: { userId, emailThreadId: providerThreadId },
      select: {
        id: true,
      },
    });
    if (existing) return false;
    await this.replyDraftRepository.save(
      this.replyDraftRepository.create({
        userId,
        emailThreadId: providerThreadId,
        content: htmlBody,
        replyMode: "reply",
        recipients: recipient,
        // Flags the thread in the inbox until the user sends, edits or discards it.
        source: REPLY_DRAFT_SOURCES.AUTO_RESPONDER,
      }),
    );
    return true;
  }
}
