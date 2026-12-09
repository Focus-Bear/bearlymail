import {
  AUTOMATED_SENDER_PATTERNS,
  AUTOMATED_SUBJECT_PATTERNS,
  matchesAnyPattern,
  NEWSLETTER_SENDER_PATTERNS,
  NEWSLETTER_SUBJECT_PATTERNS,
  TRANSACTIONAL_SENDER_PATTERNS,
  TRANSACTIONAL_SUBJECT_PATTERNS,
} from "../auto-responder/automated-email-patterns";
import { tokenize } from "../auto-responder/qa-retrieval";
import { QA_EXTRACTION } from "../constants/llm-constants";
import { cleanEmailContent } from "../llm/email-content-cleaner";
import {
  type ExtractedQaCluster,
  QA_ANSWER_KINDS,
} from "../llm/qa-extraction-response";
import { extractEmailAddress } from "../utils/email-address.utils";

/** A message the user sent, as fetched from their Sent folder. */
export interface QaSentReply {
  threadId: string;
  subject: string;
  body: string;
  htmlBody?: string;
  receivedAt: Date;
}

/** A synced message someone sent the user. */
export interface QaInboundMessage {
  threadId: string;
  from: string;
  subject: string;
  body: string;
  htmlBody?: string;
  receivedAt: Date;
}

/** One real question and the user's reply to it, ready for the model. */
export interface QaCandidatePair {
  id: number;
  /** Lower-cased sender address; never sent to the model. */
  askerAddress: string;
  /** "Person 3": lets the model see who asked without seeing their address. */
  askerLabel: string;
  subject: string;
  question: string;
  reply: string;
}

export interface VerifiedFaq {
  question: string;
  answer: string;
  askerCount: number;
}

// A direct question mark, or the ways people ask without one ("Could you
// send…", "I'd love to come on the show", "Would that fit your podcast").
const REQUEST_PHRASE =
  /\b(can|could|would|will) you\b|\bdo (you|we|i)\b|\bis (there|it)\b|\bhow (do|does|can|much|many|long)\b|\bwhat('s| is| are| does)\b|\bwhen (is|will|can|does)\b|\bwhere (is|can|do)\b|\bplease (let me know|advise|confirm|send)\b|\bwondering\b|\b(i'?d|i would|we'?d|we would) love to\b|\bwould (that|this|it) (fit|work|suit)\b/i;

// "Re:" in English, German ("AW:") and Scandinavian ("SV:") mail clients.
const REPLY_SUBJECT_PREFIX = /^\s*(re|aw|sv)\s*:/i;

// The facts an answer can get wrong: links, email addresses and numbers
// (prices, times, counts, percentages).
const VERIFIABLE_FACT =
  /https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\d+(?:[.,:]\d+)*/g;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;
// Links and email addresses in a reply, compared across replies to spot the
// same standard answer given to different people.
const ANSWER_LINK = /https?:\/\/[^\s)<>"']+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

// "Any updates on this?", "Can you help with that?": the topic is a pointer
// into the thread, so the question means nothing to the next asker. Limited
// to a preposition + demonstrative at the very end, which never carries its
// own topic; "it"/"them" are left out because they often refer back within
// the same question ("Do you groom cats, and how long does it take?").
const THREAD_POINTER_QUESTION_ENDING =
  /\b(on|with|about|for|of|to|regarding)\s+(this|that|these|those)\s*\?$/i;

// Answers written as instructions to an agent rather than as the reply
// itself: they talk ABOUT the asker ("Instruct the user to…", "Tell the
// sender…") or open with something a reply never says to its reader
// ("Reiterate…", "Apologise for…", "Direct the team…"). Kept to phrasings a
// real reply does not use, so a genuine answer is never dropped by them;
// "Provide…" and "Request…" are left to the model because "Provide your order
// number and…" is a perfectly good reply.
const AGENT_INSTRUCTION_PATTERNS: readonly RegExp[] = [
  /\bthe (asker|requester)s?\b/i,
  /\b(instruct|tell|ask|direct|remind|advise|inform|thank)\s+the\s+senders?\b/i,
  /\b(instruct|direct|advise|inform)\s+the\s+users?\b/i,
  /^(instruct|reiterate|apologi[sz]e)\b/i,
  /^direct\s+the\b/i,
];

const PERSON_LABEL_PREFIX = "Person";
const QUESTION_MARK = "?";

function isMachineSender(address: string): boolean {
  return (
    matchesAnyPattern(address, AUTOMATED_SENDER_PATTERNS) ||
    matchesAnyPattern(address, NEWSLETTER_SENDER_PATTERNS) ||
    matchesAnyPattern(address, TRANSACTIONAL_SENDER_PATTERNS)
  );
}

/**
 * Receipt and invite subjects only mark machine mail when they open the
 * thread: a person writing back on "Re: Your order #123" is a customer asking
 * about their order, which is exactly the kind of question an FAQ is for.
 */
function isMachineSubject(subject: string): boolean {
  if (
    matchesAnyPattern(subject, AUTOMATED_SUBJECT_PATTERNS) ||
    matchesAnyPattern(subject, NEWSLETTER_SUBJECT_PATTERNS)
  ) {
    return true;
  }
  if (REPLY_SUBJECT_PREFIX.test(subject)) return false;
  return matchesAnyPattern(subject, TRANSACTIONAL_SUBJECT_PATTERNS);
}

/** True for mail no person wrote: notifications, newsletters, receipts, invites. */
export function isMachineMail(from: string, subject: string): boolean {
  return (
    isMachineSender(extractEmailAddress(from)) || isMachineSubject(subject)
  );
}

export function looksLikeQuestion(text: string): boolean {
  return text.includes(QUESTION_MARK) || REQUEST_PHRASE.test(text);
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** The latest message from someone else in the thread, sent before the reply. */
function findQuestionFor(
  reply: QaSentReply,
  inboundByThread: Map<string, QaInboundMessage[]>,
  userAddresses: Set<string>,
): QaInboundMessage | undefined {
  const earlier = (inboundByThread.get(reply.threadId) ?? []).filter(
    (message) =>
      message.receivedAt < reply.receivedAt &&
      !userAddresses.has(extractEmailAddress(message.from)),
  );
  return earlier.sort(
    (first, second) => second.receivedAt.getTime() - first.receivedAt.getTime(),
  )[0];
}

function groupByThread(
  messages: QaInboundMessage[],
): Map<string, QaInboundMessage[]> {
  const byThread = new Map<string, QaInboundMessage[]>();
  for (const message of messages) {
    byThread.set(message.threadId, [
      ...(byThread.get(message.threadId) ?? []),
      message,
    ]);
  }
  return byThread;
}

/** "Person 1", "Person 2"…: a stable label per sender for this run. */
function labelAsker(
  address: string,
  labelByAddress: Map<string, string>,
): string {
  const existing = labelByAddress.get(address);
  if (existing) return existing;
  const label = `${PERSON_LABEL_PREFIX} ${labelByAddress.size + 1}`;
  labelByAddress.set(address, label);
  return label;
}

/** A reply to a real message from a person, before it is picked for the model. */
interface QaCandidate {
  askerAddress: string;
  subject: string;
  question: string;
  reply: string;
  /** The message reads as a question or request on its own. */
  asksSomething: boolean;
}

/**
 * The message a reply answered, or undefined when the pair can never be an
 * FAQ: new mail or forwards (no earlier message from someone else), threads
 * the auto-responder replied in (its canned text would look like a perfect
 * FAQ), machine mail and one-line replies.
 */
function toCandidate(
  reply: QaSentReply,
  inboundByThread: Map<string, QaInboundMessage[]>,
  userAddresses: Set<string>,
): QaCandidate | undefined {
  const inbound = findQuestionFor(reply, inboundByThread, userAddresses);
  if (!inbound || isMachineMail(inbound.from, inbound.subject)) return;

  const question = cleanEmailContent(
    inbound.body,
    inbound.htmlBody,
    QA_EXTRACTION.PAIR_PREVIEW_CHARS,
  );
  const replyText = cleanEmailContent(
    reply.body,
    reply.htmlBody,
    QA_EXTRACTION.PAIR_PREVIEW_CHARS,
  );
  if (countWords(replyText) < QA_EXTRACTION.MIN_REPLY_WORDS) return;

  return {
    askerAddress: extractEmailAddress(inbound.from),
    subject: inbound.subject,
    question,
    reply: replyText,
    asksSomething: looksLikeQuestion(question),
  };
}

function normaliseLink(link: string): string {
  return link
    .toLowerCase()
    .replace(TRAILING_PUNCTUATION, "")
    .replace(/\/$/, "");
}

/** The links and addresses in a reply: the surest sign of a standard answer. */
function extractAnswerLinks(reply: string): Set<string> {
  return new Set((reply.match(ANSWER_LINK) ?? []).map(normaliseLink));
}

/**
 * Links that appear in so many replies they say nothing about the question:
 * a signature, a calendar link pasted into every email. A link in more replies
 * than the model sees in one run could not pick those replies out anyway, so
 * small mailboxes never lose a genuinely recurring link to this.
 */
function findUbiquitousLinks(linkSets: Set<string>[]): Set<string> {
  const replyCountByLink = new Map<string, number>();
  for (const links of linkSets) {
    for (const link of links) {
      replyCountByLink.set(link, (replyCountByLink.get(link) ?? 0) + 1);
    }
  }
  const limit = Math.max(
    QA_EXTRACTION.MAX_PAIRS_PER_RUN,
    Math.ceil(linkSets.length * QA_EXTRACTION.MAX_SHARED_LINK_SHARE),
  );
  return new Set(
    [...replyCountByLink]
      .filter(([, count]) => count > limit)
      .map(([link]) => link),
  );
}

function shareOfCommonTerms(first: Set<string>, second: Set<string>): number {
  const union = new Set([...first, ...second]);
  if (union.size === 0) return 0;
  const common = [...first].filter((term) => second.has(term)).length;
  return common / union.size;
}

function hasSharedLink(
  first: Set<string>,
  second: Set<string>,
  ignored: Set<string>,
): boolean {
  return [...first].some((link) => second.has(link) && !ignored.has(link));
}

/**
 * Indexes of candidates the user answered the same way for someone else: the
 * replies share a link (a sign-up form, a price list) or most of their words.
 * This is the user saying "I've answered this before", whatever words each
 * asker used, so these pairs are shown to the model first.
 */
export function findRecurringAnswerIndexes(replies: string[]): Set<number> {
  const linkSets = replies.map(extractAnswerLinks);
  const termSets = replies.map((reply) => tokenize(reply));
  const ubiquitousLinks = findUbiquitousLinks(linkSets);
  const recurring = new Set<number>();
  for (let first = 0; first < replies.length; first += 1) {
    for (let second = first + 1; second < replies.length; second += 1) {
      const isSameAnswer =
        hasSharedLink(linkSets[first], linkSets[second], ubiquitousLinks) ||
        shareOfCommonTerms(termSets[first], termSets[second]) >=
          QA_EXTRACTION.MIN_REPLY_SIMILARITY;
      if (!isSameAnswer) continue;
      recurring.add(first);
      recurring.add(second);
    }
  }
  return recurring;
}

/** Recurring answers from different people, regardless of how they asked. */
function findRecurringCandidates(candidates: QaCandidate[]): Set<QaCandidate> {
  const recurringIndexes = findRecurringAnswerIndexes(
    candidates.map((candidate) => candidate.reply),
  );
  const recurring = candidates.filter((_, index) =>
    recurringIndexes.has(index),
  );
  // The same person getting the same answer twice is not a recurring question.
  const askers = new Set(recurring.map((candidate) => candidate.askerAddress));
  return askers.size >= QA_EXTRACTION.MIN_DISTINCT_ASKERS
    ? new Set(recurring)
    : new Set();
}

/**
 * The pairs shown to the model: replies the user gave more than one person
 * first, then other questions, newest first within each, up to the per-run
 * cap. A message that does not read as a question ("I'd be a great guest for
 * your show.") is kept only when the user answered it like other people's,
 * because the matching reply shows it was a request.
 */
function pickCandidatesForModel(candidates: QaCandidate[]): QaCandidate[] {
  const recurring = findRecurringCandidates(candidates);
  const others = candidates.filter(
    (candidate) => !recurring.has(candidate) && candidate.asksSomething,
  );
  return [...recurring, ...others].slice(0, QA_EXTRACTION.MAX_PAIRS_PER_RUN);
}

/**
 * Pairs each of the user's replies with the message it answered, keeping only
 * real questions and requests from real people that the user answered with
 * substance (see {@link toCandidate}). One pair per thread, so a long
 * back-and-forth counts once.
 */
export function buildQaCandidatePairs(options: {
  sentReplies: QaSentReply[];
  inboundMessages: QaInboundMessage[];
  userAddresses: Set<string>;
  automatedReplyThreadIds: Set<string>;
}): QaCandidatePair[] {
  const {
    sentReplies,
    inboundMessages,
    userAddresses,
    automatedReplyThreadIds,
  } = options;
  const inboundByThread = groupByThread(inboundMessages);
  const usedThreads = new Set<string>();
  const candidates: QaCandidate[] = [];

  const newestFirst = [...sentReplies].sort(
    (first, second) => second.receivedAt.getTime() - first.receivedAt.getTime(),
  );
  for (const reply of newestFirst) {
    if (candidates.length >= QA_EXTRACTION.MAX_CANDIDATE_PAIRS) break;
    if (usedThreads.has(reply.threadId)) continue;
    if (automatedReplyThreadIds.has(reply.threadId)) continue;
    const candidate = toCandidate(reply, inboundByThread, userAddresses);
    if (!candidate) continue;
    usedThreads.add(reply.threadId);
    candidates.push(candidate);
  }

  const labelByAddress = new Map<string, string>();
  return pickCandidatesForModel(candidates).map((candidate, index) => ({
    id: index + 1,
    askerAddress: candidate.askerAddress,
    askerLabel: labelAsker(candidate.askerAddress, labelByAddress),
    subject: candidate.subject,
    question: candidate.question,
    reply: candidate.reply,
  }));
}

export function countDistinctAskers(pairs: QaCandidatePair[]): number {
  return new Set(pairs.map((pair) => pair.askerAddress)).size;
}

/** The text block the extract-common-questions prompt receives as `pairsText`. */
export function formatQaPairsForPrompt(pairs: QaCandidatePair[]): string {
  return pairs
    .map((pair) =>
      [
        `[${pair.id}] Asked by: ${pair.askerLabel}`,
        `Subject: ${pair.subject}`,
        `Question: ${pair.question}`,
        `User's reply: ${pair.reply}`,
      ].join("\n"),
    )
    .join("\n\n---\n\n");
}

function isWellFormedCluster(cluster: ExtractedQaCluster): boolean {
  const question = cluster.question.trim();
  const answer = cluster.answer.trim();
  return (
    question.endsWith(QUESTION_MARK) &&
    question.length <= QA_EXTRACTION.MAX_QUESTION_CHARS &&
    answer.length > 0 &&
    answer.length <= QA_EXTRACTION.MAX_ANSWER_CHARS &&
    cluster.confidence >= QA_EXTRACTION.MIN_CONFIDENCE
  );
}

/** True for a question whose topic is "this"/"that" from the thread it came from. */
export function isThreadPointerQuestion(question: string): boolean {
  return THREAD_POINTER_QUESTION_ENDING.test(question.trim());
}

/** True for an answer that tells an agent what to do instead of being the reply. */
export function isAgentInstruction(answer: string): boolean {
  const trimmed = answer.trim();
  return AGENT_INSTRUCTION_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * True when the FAQ could be sent unchanged to the next person who asks. The
 * model's own verdict decides most cases (nudges, order/bug status, answers
 * that describe an action); the deterministic checks only catch the
 * unambiguous shapes it has been seen to let through.
 */
function isReusableFaq(cluster: ExtractedQaCluster): boolean {
  return (
    cluster.answerKind === QA_ANSWER_KINDS.REUSABLE &&
    !isThreadPointerQuestion(cluster.question) &&
    !isAgentInstruction(cluster.answer)
  );
}

function extractFacts(text: string): string[] {
  return (text.match(VERIFIABLE_FACT) ?? []).map((fact) =>
    fact.toLowerCase().replace(TRAILING_PUNCTUATION, ""),
  );
}

/**
 * True when every link, address and number in the answer appears in one of
 * the user's own replies. The auto-responder sends learned answers to real
 * people, so a price or link the model made up must never get through.
 */
export function isAnswerGroundedInReplies(
  answer: string,
  replies: string[],
): boolean {
  const statedFacts = new Set(replies.flatMap(extractFacts));
  return extractFacts(answer).every((fact) => statedFacts.has(fact));
}

function findClusterPairs(
  cluster: ExtractedQaCluster,
  pairById: Map<number, QaCandidatePair>,
): QaCandidatePair[] {
  return [...new Set(cluster.pairIds)]
    .map((pairId) => pairById.get(pairId))
    .filter((pair): pair is QaCandidatePair => Boolean(pair));
}

/**
 * Quality gate on the model's proposals. The repeat count comes from our own
 * data, never from the model: a cluster survives only if it is a reusable
 * answer (not a thread-bound nudge, a one-off case or a description of what to
 * do), its pairs exist, were asked by at least MIN_DISTINCT_ASKERS different
 * people, and its answer states no fact those people were not actually told.
 */
export function verifyQaClusters(
  clusters: ExtractedQaCluster[],
  pairs: QaCandidatePair[],
): VerifiedFaq[] {
  const pairById = new Map(pairs.map((pair) => [pair.id, pair]));
  const verified: VerifiedFaq[] = [];
  for (const cluster of clusters) {
    if (!isWellFormedCluster(cluster) || !isReusableFaq(cluster)) continue;
    const clusterPairs = findClusterPairs(cluster, pairById);
    const askerCount = countDistinctAskers(clusterPairs);
    if (askerCount < QA_EXTRACTION.MIN_DISTINCT_ASKERS) continue;
    const replies = clusterPairs.map((pair) => pair.reply);
    if (!isAnswerGroundedInReplies(cluster.answer, replies)) continue;
    verified.push({
      question: cluster.question.trim(),
      answer: cluster.answer.trim(),
      askerCount,
    });
  }
  return verified.sort((first, second) => second.askerCount - first.askerCount);
}
