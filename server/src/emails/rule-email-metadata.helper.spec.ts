import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import { buildRuleEmailMetadataFromThread } from "./rule-email-metadata.helper";

const ISSUE_URL = "https://github.com/Focus-Bear/Mac-App/issues/812";
const EMAIL_RECEIVED_AT = new Date("2026-09-01T10:00:00.000Z");
const FETCHED_AFTER_EMAIL = "2026-09-01T11:00:00.000Z";
const FETCHED_BEFORE_EMAIL = "2026-08-31T10:00:00.000Z";

function email(from: string): Email {
  return {
    id: "email-1",
    from,
    subject: "Re: [Focus-Bear/Mac-App] Timer drifts after sleep (Issue #812)",
    body: `@qa-tester left a comment (Focus-Bear/Mac-App#812)\n\nQA passed.\n\nView it on GitHub ${ISSUE_URL}`,
    htmlBody: null,
    receivedAt: EMAIL_RECEIVED_AT,
  } as unknown as Email;
}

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
            author: { login: "devin-ai-integration[bot]", type: "Bot" },
            projects: [{ name: "Mac App roadmap", status: "QA passed" }],
            labels: [{ name: "bug", color: "d73a4a" }],
          },
          fetchedAt,
        },
      ],
    },
  };
}

const GITHUB_SENDER = "qa-tester <notifications@github.com>";

describe("buildRuleEmailMetadataFromThread", () => {
  it("carries the thread's cached GitHub facts so github* rule conditions can match", () => {
    const metadata = buildRuleEmailMetadataFromThread(
      email(GITHUB_SENDER),
      thread(FETCHED_AFTER_EMAIL),
    );

    expect(metadata.github).toEqual(
      expect.objectContaining({
        state: "open",
        authorKind: "bot",
        projectStatuses: [{ project: "Mac App roadmap", status: "QA passed" }],
        labels: ["bug"],
      }),
    );
    expect(metadata.notificationSubtype).toMatch(/^github:issue/);
  });

  it("keeps only the author kind when the cached fetch predates the email", () => {
    const metadata = buildRuleEmailMetadataFromThread(
      email(GITHUB_SENDER),
      thread(FETCHED_BEFORE_EMAIL),
    );

    expect(metadata.github).toEqual(
      expect.objectContaining({
        state: null,
        projectStatuses: [],
        labels: [],
        authorKind: "bot",
      }),
    );
  });

  it("has no GitHub facts for ordinary mail or a thread without metadata", () => {
    expect(
      buildRuleEmailMetadataFromThread(
        email("sam@example.com"),
        thread(FETCHED_AFTER_EMAIL),
      ).github,
    ).toBeNull();
    expect(
      buildRuleEmailMetadataFromThread(email(GITHUB_SENDER), null).github
        ?.authorKind,
    ).toBeNull();
  });
});
