import {
  CLAUDE_CODE_FOOTER,
  FOOTERS,
  githubCommentEmail,
  REASON_CC,
  TEAMMATE_LOGIN,
  USER_LOGIN,
} from "./__fixtures__/github-mention-emails.fixture";
import {
  detectGithubUserMention,
  mayMentionGithubUser,
  parseGithubRecipientLogin,
} from "./github-user-mention.util";

describe("parseGithubRecipientLogin", () => {
  it("reads the login from the Cc entry that is not a GitHub reason address", () => {
    expect(parseGithubRecipientLogin(REASON_CC.MENTION)).toBe(USER_LOGIN);
  });

  it("returns null without a login-shaped recipient", () => {
    expect(parseGithubRecipientLogin(null)).toBeNull();
    expect(
      parseGithubRecipientLogin("Mention <mention@noreply.github.com>"),
    ).toBeNull();
    expect(
      parseGithubRecipientLogin('"Jane Doe" <jane@example.com>'),
    ).toBeNull();
  });
});

describe("detectGithubUserMention — mention variants", () => {
  it("detects @login in the comment even when GitHub gave another reason", () => {
    const mention = detectGithubUserMention(
      githubCommentEmail({
        comment: `@${USER_LOGIN} could you review the migration?`,
        cc: REASON_CC.AUTHOR,
        footer: FOOTERS.AUTHOR,
      }),
      USER_LOGIN,
    );

    expect(mention).toEqual({
      mentionedLogin: USER_LOGIN,
      actorLogin: TEAMMATE_LOGIN,
    });
  });

  it("does not count the mention reason Cc (X-GitHub-Reason: mention) alone", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          comment: "Can you look at this?",
          cc: REASON_CC.MENTION,
        }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it.each([
    ["HTML-part wording", FOOTERS.MENTION_HTML],
    ["plain-text wording", FOOTERS.MENTION_PLAIN],
  ])(
    "does not count the 'you were mentioned' footer alone (%s)",
    (_l, footer) => {
      expect(
        detectGithubUserMention(
          githubCommentEmail({ comment: "Thoughts?", footer }),
          USER_LOGIN,
        ),
      ).toBeNull();
    },
  );

  it("matches the login case-insensitively and falls back to the Cc recipient", () => {
    const mention = detectGithubUserMention(
      githubCommentEmail({ comment: `cc @${USER_LOGIN.toUpperCase()}` }),
      null,
    );

    expect(mention?.mentionedLogin).toBe(USER_LOGIN);
  });

  it("finds nothing without a login to look for", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          comment: `@${USER_LOGIN} please check`,
          cc: '"Octo User" <user@example.com>, Mention <mention@noreply.github.com>',
          footer: FOOTERS.MENTION_HTML,
        }),
        null,
      ),
    ).toBeNull();
  });

  it("ignores @login inside quoted reply text in the plain-text part", () => {
    const comment = [
      `> @${USER_LOGIN} said this was fixed in 1.27`,
      "> and asked for a retest.",
      "",
      "Retested, still failing on Android.",
    ].join("\n");

    expect(
      detectGithubUserMention(githubCommentEmail({ comment }), USER_LOGIN),
    ).toBeNull();
  });

  it("ignores @login inside a quoted <blockquote> in the HTML part", () => {
    const email = {
      ...githubCommentEmail({ comment: "Retested, still failing." }),
      body: null,
      htmlBody: `<p><strong>${TEAMMATE_LOGIN}</strong> left a comment</p><blockquote><p>Thanks <a class="user-mention" href="https://github.com/${USER_LOGIN}">@${USER_LOGIN}</a> <blockquote>nested</blockquote> for the fix</p></blockquote><p>Retested, still failing.</p>`,
    };

    expect(detectGithubUserMention(email, USER_LOGIN)).toBeNull();
  });

  it("counts an HTML user-mention link outside any quote", () => {
    const email = {
      ...githubCommentEmail({ comment: "" }),
      body: null,
      htmlBody: `<p><strong>${TEAMMATE_LOGIN}</strong> left a comment</p><blockquote>old text</blockquote><p><a class="user-mention" href="https://github.com/${USER_LOGIN}">@${USER_LOGIN}</a> can you retest?</p>`,
    };

    expect(detectGithubUserMention(email, USER_LOGIN)).not.toBeNull();
  });

  it("ignores a longer login, an email address and someone else's handle", () => {
    for (const comment of [
      `@${USER_LOGIN}-bot ran the job`,
      `mail me at ops@${USER_LOGIN}.dev`,
      "@someone-else please check",
    ]) {
      expect(
        detectGithubUserMention(githubCommentEmail({ comment }), USER_LOGIN),
      ).toBeNull();
    }
  });

  it("does not treat a team mention as a mention of the user", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          comment: "@acme/reviewers please look",
          cc: REASON_CC.TEAM_MENTION,
          footer:
            "You are receiving this email because you are on a team that was mentioned.",
        }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it("ignores mail that is not a GitHub notification", () => {
    expect(
      detectGithubUserMention(
        {
          from: "someone@example.com",
          cc: REASON_CC.MENTION,
          body: `@${USER_LOGIN} hi. ${FOOTERS.MENTION_HTML}`,
        },
        USER_LOGIN,
      ),
    ).toBeNull();
  });
});

describe("mayMentionGithubUser (routing gate)", () => {
  it("is true when the comment @-mentions anyone", () => {
    expect(
      mayMentionGithubUser(
        githubCommentEmail({ comment: "@someone-else please check" }),
      ),
    ).toBe(true);
  });

  it("is false for a comment that @-mentions nobody, whatever the reason Cc says", () => {
    expect(
      mayMentionGithubUser(
        githubCommentEmail({
          comment: "QA FAILED on Android.",
          cc: REASON_CC.MENTION,
          footer: FOOTERS.MENTION_HTML,
        }),
      ),
    ).toBe(false);
  });

  it("is false for an @handle that only appears in quoted text", () => {
    expect(
      mayMentionGithubUser(
        githubCommentEmail({ comment: `> @${USER_LOGIN} wrote this\nok` }),
      ),
    ).toBe(false);
  });
});

describe("detectGithubUserMention — the user's own and AI agents' comments", () => {
  const mentioning = { cc: REASON_CC.MENTION, footer: FOOTERS.MENTION_HTML };

  it("excludes a comment written by the user's connected account", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          ...mentioning,
          author: USER_LOGIN,
          comment: `Note to self @${USER_LOGIN}`,
        }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it("excludes the user's own comment when only the Cc recipient names them", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          ...mentioning,
          author: USER_LOGIN,
          comment: `Done, reminder for @${USER_LOGIN} to release.`,
        }),
        null,
      ),
    ).toBeNull();
  });

  it("excludes a comment whose From display name is the user's login", () => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          ...mentioning,
          fromName: USER_LOGIN,
          comment: `ok @${USER_LOGIN}`,
        }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it.each([
    "claude[bot]",
    "claude",
    "gemini-code-assist[bot]",
    "gemini-code-assist",
    "github-actions[bot]",
    "copilot-pull-request-reviewer[bot]",
    "coderabbitai",
    "dependabot[bot]",
  ])("excludes a comment by the %s agent", (agent) => {
    expect(
      detectGithubUserMention(
        githubCommentEmail({
          ...mentioning,
          author: agent,
          fromName: agent,
          comment: `@${USER_LOGIN} here is my review.`,
        }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it.each([
    ["the Claude Code footer", `Fixed the bug.\n\n${CLAUDE_CODE_FOOTER}`],
    [
      "a Co-Authored-By: Claude trailer",
      "Fixed.\n\nCo-Authored-By: Claude Opus <noreply@anthropic.com>",
    ],
    [
      "the Claude GitHub Action progress line",
      `**Claude finished @${USER_LOGIN}'s task** in 2m`,
    ],
    [
      "a Claude Code session link",
      "Session: https://claude.ai/code/session_0123",
    ],
  ])(
    "excludes a comment carrying %s, whoever's account posted it",
    (_label, body) => {
      expect(
        detectGithubUserMention(
          githubCommentEmail({
            ...mentioning,
            comment: `@${USER_LOGIN} ${body}`,
          }),
          USER_LOGIN,
        ),
      ).toBeNull();
    },
  );

  it("finds Claude's footer at the end of a very long comment", () => {
    const longComment = `@${USER_LOGIN} ${"details ".repeat(5000)}\n${CLAUDE_CODE_FOOTER}`;

    expect(
      detectGithubUserMention(
        githubCommentEmail({ ...mentioning, comment: longComment }),
        USER_LOGIN,
      ),
    ).toBeNull();
  });

  it("still counts a teammate's comment that merely mentions Claude", () => {
    const mention = detectGithubUserMention(
      githubCommentEmail({
        ...mentioning,
        comment: `@${USER_LOGIN} Claude's fix broke the build, can you look?`,
      }),
      USER_LOGIN,
    );

    expect(mention).not.toBeNull();
  });
});
