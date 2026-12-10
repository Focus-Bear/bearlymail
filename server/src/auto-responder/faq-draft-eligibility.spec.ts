import { MILLISECONDS } from "../constants/time-constants";
import { NEW_PITCH } from "../test/helpers/podcast-pitch.fixtures";
import { FAQ_DRAFT, FAQ_DRAFT_SKIP_REASONS } from "./faq-draft.constants";
import {
  type FaqDraftEmail,
  type FaqDraftThreadState,
  findFaqDraftBlocker,
} from "./faq-draft-eligibility";

const USER_EMAIL = "sam@calmfocus.example";
const NOW = new Date("2026-12-09T05:00:00Z");

function pitchEmail(overrides: Partial<FaqDraftEmail> = {}): FaqDraftEmail {
  return {
    from: NEW_PITCH.from,
    fromName: NEW_PITCH.fromName,
    replyTo: null,
    subject: NEW_PITCH.subject,
    unsubscribeOptions: null,
    sentByAutoResponder: false,
    phishingConfidence: null,
    receivedAt: new Date(NOW.getTime() - MILLISECONDS.HOUR),
    ...overrides,
  };
}

function stateFor(
  email: FaqDraftEmail,
  overrides: Partial<FaqDraftThreadState> = {},
): FaqDraftThreadState {
  return {
    latestEmail: email,
    userAddresses: new Set([USER_EMAIL]),
    hasUserReplied: false,
    hasAutoResponse: false,
    hasDraft: false,
    now: NOW,
    ...overrides,
  };
}

describe("findFaqDraftBlocker", () => {
  it("lets a pitch agency writing one-to-one on a guest's behalf through, like any person", () => {
    expect(findFaqDraftBlocker(stateFor(pitchEmail()))).toBeNull();
  });

  it.each([
    ["a no-reply sender", { from: "no-reply@podcasts.example" }],
    [
      "a no-reply word inside the address",
      { from: "sc-noreply@search.example" },
    ],
    ["a notifications sender", { from: "notifications@github.example" }],
    [
      "a GitHub-style app account",
      { from: "ci@builds.example", fromName: "release-bot[bot]" },
    ],
    [
      "a name ending in Bot",
      { from: "ci@builds.example", fromName: "Release Bot" },
    ],
    [
      "replies going to a no-reply address",
      { replyTo: "noreply@mailer.example" },
    ],
    ["a receipt", { subject: "Your order confirmation #4411" }],
    [
      "Google Meet's Gemini meeting notes",
      { from: "gemini-notes@google.com", fromName: "Gemini" },
    ],
    [
      "a Substack newsletter sent from the main domain",
      { from: "autisticculture@substack.com" },
    ],
    [
      "a Substack newsletter sent from a custom subdomain",
      { from: "news@founders.substack.com" },
    ],
  ])("treats %s as automated", (_, overrides) => {
    expect(findFaqDraftBlocker(stateFor(pitchEmail(overrides)))).toBe(
      FAQ_DRAFT_SKIP_REASONS.AUTOMATED_SENDER,
    );
  });

  it("treats mail with a List-Unsubscribe header or unsubscribe link as bulk", () => {
    const listMail = pitchEmail({
      unsubscribeOptions: {
        httpsUrl: "https://list.example/u",
        oneClick: true,
      },
    });

    expect(findFaqDraftBlocker(stateFor(listMail))).toBe(
      FAQ_DRAFT_SKIP_REASONS.BULK_MAIL,
    );
  });

  it("never drafts on the user's own message", () => {
    expect(
      findFaqDraftBlocker(stateFor(pitchEmail({ from: USER_EMAIL }))),
    ).toBe(FAQ_DRAFT_SKIP_REASONS.FROM_USER);
  });

  it.each([
    [{ hasUserReplied: true }, FAQ_DRAFT_SKIP_REASONS.USER_ALREADY_REPLIED],
    [{ hasAutoResponse: true }, FAQ_DRAFT_SKIP_REASONS.AUTO_RESPONDED],
    [{ hasDraft: true }, FAQ_DRAFT_SKIP_REASONS.HAS_DRAFT],
  ])("leaves a thread alone when %o", (overrides, reason) => {
    expect(findFaqDraftBlocker(stateFor(pitchEmail(), overrides))).toBe(reason);
  });

  it.each(["medium", "high"])(
    "never drafts a reply to %s-risk phishing",
    (level) => {
      expect(
        findFaqDraftBlocker(
          stateFor(pitchEmail({ phishingConfidence: level })),
        ),
      ).toBe(FAQ_DRAFT_SKIP_REASONS.SUSPECTED_PHISHING);
    },
  );

  it("skips mail older than the draft window (a backfill or re-sync)", () => {
    const old = pitchEmail({
      receivedAt: new Date(
        NOW.getTime() - (FAQ_DRAFT.MAX_EMAIL_AGE_HOURS + 1) * MILLISECONDS.HOUR,
      ),
    });

    expect(findFaqDraftBlocker(stateFor(old))).toBe(
      FAQ_DRAFT_SKIP_REASONS.TOO_OLD,
    );
  });
});
