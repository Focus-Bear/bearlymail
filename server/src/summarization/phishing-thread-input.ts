/**
 * What the phishing check judges in a thread: only what other people wrote.
 *
 * The verdict is stored on every email in the thread, and it used to be
 * built from the whole thread — the user's own sent messages included, and
 * replies still carrying the user's quoted text. A contact replying to the
 * user's invitation to their own review portal (a `*.workers.dev` link plus a
 * login) was flagged as credential harvesting: the check was judging the
 * user's words, not the contact's.
 */

import { PHISHING_THREAD_MESSAGE_PREFIX } from "../constants/phishing.constants";
import { QUERY_LIMITS } from "../constants/query-limits";
import {
  cleanEmailContent,
  MessageBodies,
  stripQuotedAndForwardedContent,
  stripQuotedReplies,
} from "../llm/email-content-cleaner";
import {
  EMPTY_PHISHING_SIGNALS,
  extractMessageLinkHosts,
  extractPhishingSignals,
  mergePhishingSignalSets,
  PhishingCheckInput,
  PhishingEmailContext,
} from "./phishing-detection.service";
import { isEmailFromUser } from "./summarization.helpers";

/** The email fields the phishing check reads. */
export type PhishingThreadEmail = Omit<
  PhishingEmailContext,
  "trustedLinkDomains"
> & {
  from?: string;
  body?: string | null;
};

interface OthersMessage {
  email: PhishingThreadEmail;
  content: MessageBodies;
}

const MESSAGE_SEPARATOR = "\n\n";

/**
 * A reply's quoted text repeats an earlier message of the thread, which is
 * judged on its own row or was written by the user. The first message has
 * nothing earlier to quote: "quoted history" there is fabricated or forwarded
 * (a fake "RE:" chain is a phishing staple), so it stays in.
 */
function authoredContentOf(
  email: PhishingThreadEmail,
  hasEarlierMessage: boolean,
): MessageBodies {
  if (!hasEarlierMessage) {
    return { body: email.body ?? "", htmlBody: email.htmlBody ?? null };
  }
  return stripQuotedReplies(email.body, email.htmlBody);
}

/**
 * Hosts the user linked to in words they typed. Quoted and forwarded text is
 * left out, or a user asking "is this legit?" about a phishing link would
 * vouch for it.
 */
function collectUserSharedLinkHosts(
  userMessages: PhishingThreadEmail[],
): string[] {
  const hosts = userMessages.flatMap((email) => {
    const typed = stripQuotedAndForwardedContent(email.body, email.htmlBody);
    return extractMessageLinkHosts(typed.body, typed.htmlBody);
  });
  return [...new Set(hosts)];
}

function senderLabel(email: PhishingThreadEmail): string {
  const address = email.from ?? "";
  const name = email.fromName?.trim();
  return name ? `${name} <${address}>` : address;
}

function cleanForPhishingCheck(content: MessageBodies): string {
  return cleanEmailContent(
    content.body,
    content.htmlBody,
    QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH,
  );
}

/**
 * The others' messages, newest first, as labelled blocks that fit the
 * model's body budget; the newest always gets in.
 */
function formatThreadForCheck(messages: OthersMessage[]): string {
  const budget = QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH;
  const blocks: string[] = [];
  let used = 0;
  for (const { email, content } of messages) {
    const block = `${PHISHING_THREAD_MESSAGE_PREFIX}${senderLabel(email)}]:\n"""\n${cleanForPhishingCheck(content)}\n"""`;
    if (blocks.length > 0 && used + block.length > budget) break;
    blocks.push(block);
    used += block.length + MESSAGE_SEPARATOR.length;
  }
  return blocks.join(MESSAGE_SEPARATOR);
}

/**
 * Build the phishing check's input from a thread in chronological order.
 * The user's own messages are never judged; their links count as trusted,
 * and how many there are tells the model this sender is replying in a
 * conversation the user takes part in. That lowers the risk without clearing
 * it: a contact's compromised account sending a new link is still judged on
 * what it sent.
 */
export function buildPhishingCheckInput(
  threadEmails: PhishingThreadEmail[],
  userEmail: string,
): PhishingCheckInput {
  const isFromUser = (email: PhishingThreadEmail) =>
    isEmailFromUser(email.from, userEmail);
  const userMessages = threadEmails.filter(isFromUser);
  const othersMessages: OthersMessage[] = threadEmails
    .flatMap((email, index) =>
      isFromUser(email)
        ? []
        : [{ email, content: authoredContentOf(email, index > 0) }],
    )
    .reverse();

  if (othersMessages.length === 0) {
    return { emailBody: null, phishingSignals: EMPTY_PHISHING_SIGNALS };
  }

  const userSharedLinkDomains = collectUserSharedLinkHosts(userMessages);
  const trustedLinkDomains = new Set(userSharedLinkDomains);
  const othersSignals = othersMessages.reduce(
    (merged, { email, content }) =>
      mergePhishingSignalSets(
        merged,
        extractPhishingSignals(email.from, content.body, {
          fromName: email.fromName,
          replyTo: email.replyTo,
          subject: email.subject,
          htmlBody: content.htmlBody,
          senderAuthResults: email.senderAuthResults,
          trustedLinkDomains,
        }),
      ),
    EMPTY_PHISHING_SIGNALS,
  );

  const isSingleEmail = threadEmails.length === 1;
  return {
    emailBody: isSingleEmail
      ? cleanForPhishingCheck(othersMessages[0].content)
      : formatThreadForCheck(othersMessages),
    phishingSignals: {
      ...othersSignals,
      userMessageCount: userMessages.length,
      userSharedLinkDomains,
    },
  };
}
