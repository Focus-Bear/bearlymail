import type { Repository } from "typeorm";

import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import type { BatchEmailPayload } from "./batch-email-payloads.helper";
import {
  loadSettledGithubSignalsByEmailId,
  settledGithubSignalsByEmailId,
  withGithubFacts,
} from "./batch-github-facts.helper";

const ISSUE_URL = "https://github.com/Focus-Bear/Mac-App/issues/812";
const GITHUB_THREAD_ID = "thread-gh";
const PLAIN_THREAD_ID = "thread-plain";

const githubEmail = {
  id: "email-gh",
  emailThreadId: GITHUB_THREAD_ID,
  from: "qa-tester <notifications@github.com>",
  subject: "Re: [Focus-Bear/Mac-App] Timer drifts (Issue #812)",
  body: `@qa-tester left a comment (Focus-Bear/Mac-App#812)\n\nView it on GitHub ${ISSUE_URL}`,
  htmlBody: null,
  receivedAt: new Date("2026-09-01T10:00:00.000Z"),
} as unknown as Email;

const plainEmail = {
  id: "email-plain",
  emailThreadId: PLAIN_THREAD_ID,
  from: "sam@example.com",
  subject: "Lunch?",
  body: "Free on Friday?",
  htmlBody: null,
} as unknown as Email;

function thread(fetchedAt: string): Pick<EmailThread, "githubMetadata"> {
  return {
    githubMetadata: {
      links: [
        {
          type: "issue",
          owner: "Focus-Bear",
          repo: "Mac-App",
          number: 812,
          url: ISSUE_URL,
          status: {
            state: "open",
            author: { login: "jeremy", type: "User" },
            projects: [{ name: "Mac App roadmap", status: "QA passed" }],
          },
          fetchedAt,
        },
      ],
    },
  };
}

function payload(emailKey: string): BatchEmailPayload {
  return { emailKey, from: "", subject: "", body: "" };
}

describe("settledGithubSignalsByEmailId", () => {
  it("builds facts for GitHub mail only", () => {
    const signals = settledGithubSignalsByEmailId(
      [githubEmail, plainEmail],
      new Map([[GITHUB_THREAD_ID, thread("2026-09-01T11:00:00.000Z")]]),
    );

    expect([...signals.keys()]).toEqual([githubEmail.id]);
    expect(signals.get(githubEmail.id)?.projectStatuses).toEqual([
      { project: "Mac App roadmap", status: "QA passed" },
    ]);
  });

  it("drops the volatile facts when the cached fetch predates the email", () => {
    const signals = settledGithubSignalsByEmailId(
      [githubEmail],
      new Map([[GITHUB_THREAD_ID, thread("2026-08-31T10:00:00.000Z")]]),
    );

    expect(signals.get(githubEmail.id)).toEqual(
      expect.objectContaining({
        state: null,
        projectStatuses: [],
        authorKind: "human",
      }),
    );
  });
});

describe("withGithubFacts", () => {
  it("attaches the prompt facts line to GitHub mail and leaves other payloads alone", () => {
    const signals = settledGithubSignalsByEmailId(
      [githubEmail, plainEmail],
      new Map([[GITHUB_THREAD_ID, thread("2026-09-01T11:00:00.000Z")]]),
    );

    const [github, plain] = withGithubFacts(
      [payload(githubEmail.id), payload(plainEmail.id)],
      signals,
    );

    expect(github.githubFacts).toContain("Item: issue #812 Focus-Bear/Mac-App");
    expect(github.githubFacts).toContain(
      "project status: QA passed (Mac App roadmap)",
    );
    expect(plain).not.toHaveProperty("githubFacts");
  });
});

describe("loadSettledGithubSignalsByEmailId", () => {
  it("runs no query when the batch has no GitHub mail", async () => {
    const find = jest.fn();

    const signals = await loadSettledGithubSignalsByEmailId(
      { find } as unknown as Repository<EmailThread>,
      [plainEmail],
    );

    expect(signals.size).toBe(0);
    expect(find).not.toHaveBeenCalled();
  });
});
