import { Repository } from "typeorm";

import { Contact } from "../database/entities/contact.entity";
import { Email } from "../database/entities/email.entity";
import { EncryptionHelper } from "../encryption/encryption.helper";
import { extractEmailAddress } from "../utils/email-address.utils";
import {
  buildRecipientHmacPattern,
  computeEmailHmac,
} from "../utils/hmac-email";
import { SearchIndexHelper } from "./search-index.helper";

export interface KnownSenderRepositories {
  contactRepository: Repository<Contact>;
  emailRepository: Repository<Email>;
}

/**
 * A sender is known when they are in the user's contacts, or the user has
 * personally emailed them before (auto-responses don't count). Shared by the
 * auto-responder (auto-send only to known senders) and the over-limit urgency
 * bump (urgency words from strangers are a scam staple).
 */
export async function isKnownSender(
  repositories: KnownSenderRepositories,
  userId: string,
  userEmail: string,
  senderAddress: string,
): Promise<boolean> {
  const address = extractEmailAddress(senderAddress);
  if (!address) return false;

  const contact = await repositories.contactRepository.findOne({
    where: { userId, emailHash: SearchIndexHelper.hashExact(address) },
    select: {
      id: true,
    },
  });
  if (contact) return true;

  const userHmac = computeEmailHmac(
    extractEmailAddress(EncryptionHelper.tryDecrypt(userEmail)),
  );
  if (!userHmac) return false;

  const previousSend = await repositories.emailRepository
    .createQueryBuilder("email")
    .select("email.id")
    .where("email.userId = :userId", { userId })
    .andWhere("email.senderEmailHmac = :userHmac", { userHmac })
    .andWhere("email.recipientEmailsHmac LIKE :recipientPattern", {
      recipientPattern: buildRecipientHmacPattern(address),
    })
    .andWhere("email.sentByAutoResponder = false")
    .limit(1)
    .getOne();
  return !!previousSend;
}
