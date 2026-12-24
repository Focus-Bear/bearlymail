import { PRIORITY_BAND_REPRESENTATIVE_SCORE } from "../constants/priority-band";
import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import {
  FOOTERS,
  githubCommentEmail,
  REASON_CC,
  TEAMMATE_LOGIN,
  USER_LOGIN,
} from "../github/__fixtures__/github-mention-emails.fixture";
import {
  applyGithubMentionWithoutAi,
  GITHUB_MENTION_FACTOR,
  GITHUB_MENTION_PRIORITY_SCORE,
  githubMentionFloorItem,
  hasGithubMentionSignal,
  withGithubMentionFloor,
} from "./github-mention-priority.helper";

const RECEIVED_AT = new Date("2026-12-11T08:24:07Z");

function mentionEmail(overrides: Partial<Email> = {}): Email {
  return {
    ...githubCommentEmail({
      comment: `@${USER_LOGIN} can you check this?`,
      cc: REASON_CC.MENTION,
      footer: FOOTERS.MENTION_HTML,
    }),
    receivedAt: RECEIVED_AT,
    ...overrides,
  } as Email;
}

/** A comment naming nobody, on a thread where someone mentioned the user earlier. */
const accumulatedReasonEmail = (): Email =>
  ({
    ...githubCommentEmail({
      comment: "QA FAILED on Android, see the recording.",
      cc: REASON_CC.MENTION,
      footer: FOOTERS.MENTION_HTML,
    }),
    receivedAt: RECEIVED_AT,
  }) as Email;

const plainGithubEmail = (): Email =>
  ({
    ...githubCommentEmail({ comment: "Pushed a fix." }),
    receivedAt: RECEIVED_AT,
  }) as Email;

describe("githubMentionFloorItem", () => {
  it("is the urgent band", () => {
    expect(GITHUB_MENTION_PRIORITY_SCORE).toBe(
      PRIORITY_BAND_REPRESENTATIVE_SCORE.urgent,
    );
  });

  it("tops a low model score up to Urgent, overriding the model", () => {
    const item = githubMentionFloorItem({ actorLogin: TEAMMATE_LOGIN }, [
      { value: 10 },
      { value: -5 },
    ]);

    expect(item).toEqual({
      factor: GITHUB_MENTION_FACTOR,
      value: GITHUB_MENTION_PRIORITY_SCORE - 5,
      description: expect.stringContaining(`@${TEAMMATE_LOGIN}`),
    });
  });

  it("adds nothing when the score is already Urgent or there is no mention", () => {
    expect(
      githubMentionFloorItem({ actorLogin: null }, [{ value: 99 }]),
    ).toBeNull();
    expect(githubMentionFloorItem(null, [{ value: 0 }])).toBeNull();
  });
});

describe("withGithubMentionFloor", () => {
  it("appends the floor row and raises the final score to Urgent", () => {
    const result = withGithubMentionFloor(
      {
        breakdown: [{ factor: "🔥 Urgency", value: 20, description: "" }],
        finalScore: 20,
      },
      { actorLogin: null },
    );

    expect(result.finalScore).toBe(GITHUB_MENTION_PRIORITY_SCORE);
    expect(result.breakdown.map((item) => item.factor)).toEqual([
      "🔥 Urgency",
      GITHUB_MENTION_FACTOR,
    ]);
  });

  it("returns the result untouched without a mention", () => {
    const result = { breakdown: [], finalScore: 20 };

    expect(withGithubMentionFloor(result, null)).toBe(result);
  });
});

describe("hasGithubMentionSignal", () => {
  it("is true for a mention email and for any email in a flagged thread", () => {
    expect(hasGithubMentionSignal(mentionEmail(), null)).toBe(true);
    expect(
      hasGithubMentionSignal(plainGithubEmail(), {
        githubMentionedAt: RECEIVED_AT,
      }),
    ).toBe(true);
  });

  it("is false for other GitHub mail in an unflagged thread", () => {
    expect(
      hasGithubMentionSignal(plainGithubEmail(), { githubMentionedAt: null }),
    ).toBe(false);
  });

  it("is false when only GitHub's accumulated mention reason says so", () => {
    expect(
      hasGithubMentionSignal(accumulatedReasonEmail(), {
        githubMentionedAt: null,
      }),
    ).toBe(false);
  });
});

describe("applyGithubMentionWithoutAi (over the plan's AI limit)", () => {
  it("lifts the thread to Urgent and flags it", () => {
    const thread = { priorityScore: 0 } as EmailThread;

    expect(
      applyGithubMentionWithoutAi(thread, mentionEmail(), USER_LOGIN),
    ).toBe(true);

    expect(thread.priorityScore).toBe(GITHUB_MENTION_PRIORITY_SCORE);
    expect(thread.prioritySource).toBe("rule");
    expect(thread.githubMentionedAt).toEqual(RECEIVED_AT);
    expect(thread.priorityExplanation?.breakdown?.[0]?.factor).toBe(
      GITHUB_MENTION_FACTOR,
    );
  });

  it("never lowers a higher score", () => {
    const thread = { priorityScore: 99 } as EmailThread;

    applyGithubMentionWithoutAi(thread, mentionEmail(), USER_LOGIN);

    expect(thread.priorityScore).toBe(99);
    expect(thread.githubMentionedAt).toEqual(RECEIVED_AT);
  });

  it("leaves the thread alone when nothing mentions the user", () => {
    const thread = { priorityScore: 10 } as EmailThread;

    expect(
      applyGithubMentionWithoutAi(thread, plainGithubEmail(), USER_LOGIN),
    ).toBe(false);
    expect(thread.priorityScore).toBe(10);
    expect(thread.githubMentionedAt).toBeUndefined();
  });

  it("does not raise a thread on GitHub's accumulated mention reason alone", () => {
    const thread = { priorityScore: 10 } as EmailThread;

    expect(
      applyGithubMentionWithoutAi(thread, accumulatedReasonEmail(), USER_LOGIN),
    ).toBe(false);
    expect(thread.priorityScore).toBe(10);
    expect(thread.githubMentionedAt).toBeUndefined();
  });
});
