import {
  buildGithubCategorySignals,
  type GithubCategorySignals,
  type ThreadGithubMetadata,
} from "../github/github-category-signals.helper";
import { resolveNotificationSubtype } from "../utils/notification-subtype.util";
import {
  selectCleanGithubConditions,
  subtypePinsCoarsestFirst,
} from "./category-rules-github-breakdown.helper";
import type { DecryptedValidationRow } from "./category-rules-validate.helper";

const QA_PASSED_CATEGORY = "cat-qa-passed-issues";
const PR_UPDATES_CATEGORY = "cat-pr-updates";
const ISSUE_UPDATES_CATEGORY = "cat-issue-updates";
const SENDER = "notifications@github.com";
const BOARD = "Mac App roadmap";
const QA_PASSED = "QA passed";
const IN_PROGRESS = "In progress";
const RECEIVED_AT = new Date("2026-09-01T10:00:00.000Z");
const FETCHED_AT = "2026-09-01T11:00:00.000Z";

const normalise = (raw: string): string => {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).toLowerCase().trim();
};

function metadata(
  type: "issue" | "pr",
  url: string,
  number: number,
  boardStatus: string,
): ThreadGithubMetadata {
  return {
    links: [
      {
        type,
        owner: "Focus-Bear",
        repo: "Mac-App",
        number,
        url,
        status: {
          state: "open",
          author: { login: "jeremy", type: "User" },
          projects: [{ name: BOARD, status: boardStatus }],
        },
        fetchedAt: FETCHED_AT,
      },
    ],
  };
}

function issueComment(
  number: number,
  boardStatus: string,
  categoryId: string,
): DecryptedValidationRow {
  const url = `https://github.com/Focus-Bear/Mac-App/issues/${number}`;
  return {
    from: `qa-tester <${SENDER}>`,
    subject: `Re: [Focus-Bear/Mac-App] Timer drifts (Issue #${number})`,
    body: `@qa-tester left a comment (Focus-Bear/Mac-App#${number})\n\nRetested on build 412.\n\nView it on GitHub ${url}`,
    htmlBody: null,
    categoryId,
    receivedAt: RECEIVED_AT,
    githubMetadata: metadata("issue", url, number, boardStatus),
  };
}

function prComment(
  number: number,
  boardStatus: string,
  categoryId: string,
): DecryptedValidationRow {
  const url = `https://github.com/Focus-Bear/Mac-App/pull/${number}`;
  return {
    from: `qa-tester <${SENDER}>`,
    subject: `Re: [Focus-Bear/Mac-App] Fix timer drift (PR #${number})`,
    body: `@qa-tester left a comment (Focus-Bear/Mac-App#${number})\n\nRetested on build 412.\n\nView it on GitHub ${url}`,
    htmlBody: null,
    categoryId,
    receivedAt: RECEIVED_AT,
    githubMetadata: metadata("pr", url, number, boardStatus),
  };
}

function seedOf(row: DecryptedValidationRow): {
  seed: GithubCategorySignals;
  seedSubtype: string | undefined;
} {
  const email = {
    from: row.from,
    subject: row.subject,
    body: row.body,
    htmlBody: row.htmlBody,
    receivedAt: row.receivedAt,
  };
  const seed = buildGithubCategorySignals(email, row.githubMetadata);
  if (!seed) throw new Error("fixture is not a GitHub notification");
  return { seed, seedSubtype: resolveNotificationSubtype(email) ?? undefined };
}

function select(
  categoryRows: DecryptedValidationRow[],
  broadRows: DecryptedValidationRow[],
) {
  return selectCleanGithubConditions({
    categoryRows,
    broadRows,
    senderPatterns: [SENDER],
    normaliseSender: normalise,
    targetCategoryId: QA_PASSED_CATEGORY,
    ...seedOf(categoryRows[0]),
  });
}

describe("subtypePinsCoarsestFirst", () => {
  it("lists the item, event and actor pins, coarsest first", () => {
    expect(subtypePinsCoarsestFirst("github:pr:comment:bot")).toEqual([
      "github:pr",
      "github:pr:comment",
      "github:pr:comment:bot",
    ]);
  });

  it("is empty without a sub-stream", () => {
    expect(subtypePinsCoarsestFirst(undefined)).toEqual([]);
  });
});

describe("selectCleanGithubConditions", () => {
  it("pins the board status alone when it is clean", () => {
    const selection = select(
      [
        issueComment(1, QA_PASSED, QA_PASSED_CATEGORY),
        issueComment(2, QA_PASSED, QA_PASSED_CATEGORY),
      ],
      [issueComment(3, IN_PROGRESS, ISSUE_UPDATES_CATEGORY)],
    );

    expect(selection.conditions).toEqual({
      githubProjectStatusAny: [{ status: QA_PASSED, project: BOARD }],
    });
  });

  it("narrows a board status shared with PRs to the seed's item sub-stream", () => {
    // A PR on the same board is also "QA passed", so the status alone has a
    // false positive; issue comments in another category make the bare
    // `github:issue` pin unclean too. Only issue + "QA passed" separates them.
    const selection = select(
      [
        issueComment(1, QA_PASSED, QA_PASSED_CATEGORY),
        issueComment(2, QA_PASSED, QA_PASSED_CATEGORY),
      ],
      [
        prComment(10, QA_PASSED, PR_UPDATES_CATEGORY),
        issueComment(3, IN_PROGRESS, ISSUE_UPDATES_CATEGORY),
      ],
    );

    expect(selection.conditions).toEqual({
      githubProjectStatusAny: [{ status: QA_PASSED, project: BOARD }],
      notificationSubtypeAny: ["github:issue"],
    });
    expect(selection.breakdown).toEqual(
      expect.arrayContaining([
        {
          condition: `project board status is one of: ${BOARD} / ${QA_PASSED}; notification sub-stream refines github:issue`,
          truePositives: 2,
          falsePositives: 0,
        },
      ]),
    );
  });

  it("leaves a sub-stream that is clean on its own to the sub-stream draft", () => {
    // Every issue comment from this sender is a QA-passed one, so the
    // metadata-free `github:issue` rule is the better rule — no narrowed fact.
    const selection = select(
      [
        issueComment(1, QA_PASSED, QA_PASSED_CATEGORY),
        issueComment(2, QA_PASSED, QA_PASSED_CATEGORY),
      ],
      [prComment(10, QA_PASSED, PR_UPDATES_CATEGORY)],
    );

    expect(
      selection.breakdown.some((entry) =>
        entry.condition.includes("notification sub-stream"),
      ),
    ).toBe(false);
  });
});
