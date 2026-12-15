import { readFileSync } from "fs";
import { simpleParser } from "mailparser";
import { join } from "path";

import { parseImapMessage } from "../emails/providers/imap/imap-message-parser";
import {
  detectGithubUserMention,
  mayMentionGithubUser,
} from "./github-user-mention.util";

/**
 * A real (sanitised) notification: a QA comment that names nobody, on an issue
 * where an earlier comment had @-mentioned the recipient. GitHub accumulates
 * reasons per thread, so it still arrives with `X-GitHub-Reason: mention; …`,
 * the `mention@noreply.github.com` Cc and the "you were mentioned" footer.
 */
const ACCUMULATED_REASON_EML = readFileSync(
  join(__dirname, "__fixtures__", "github-accumulated-mention-reason.eml"),
  "utf8",
);
/** The `X-GitHub-Recipient` of the fixture: the login the user connected. */
const RECIPIENT_LOGIN = "octouser";
const QA_COMMENT_OPENING = "This issue related to #5621";
const MESSAGE_STATE = { isRead: false, isFlagged: false };

async function parseStoredEmail(eml: string) {
  return parseImapMessage(
    await simpleParser(eml),
    MESSAGE_STATE,
    "fixture-message-id",
  );
}

describe("GitHub mention detection on a notification with accumulated reasons", () => {
  it("keeps the misleading reason metadata the old detector trusted", async () => {
    const email = await parseStoredEmail(ACCUMULATED_REASON_EML);

    expect(email.cc).toContain("mention@noreply.github.com");
    expect(email.body).toContain(
      "You are receiving this because you were mentioned",
    );
  });

  it("is not a mention: the comment itself does not @-mention the recipient", async () => {
    const email = await parseStoredEmail(ACCUMULATED_REASON_EML);

    expect(detectGithubUserMention(email, RECIPIENT_LOGIN)).toBeNull();
    expect(detectGithubUserMention(email, null)).toBeNull();
    expect(mayMentionGithubUser(email)).toBe(false);
  });

  it("is a mention once the same comment @-mentions the recipient", async () => {
    const email = await parseStoredEmail(
      ACCUMULATED_REASON_EML.split(QA_COMMENT_OPENING).join(
        `@${RECIPIENT_LOGIN} ${QA_COMMENT_OPENING}`,
      ),
    );

    expect(detectGithubUserMention(email, RECIPIENT_LOGIN)).toEqual({
      mentionedLogin: RECIPIENT_LOGIN,
      actorLogin: "qa-tester",
    });
    expect(mayMentionGithubUser(email)).toBe(true);
  });

  it("is not a mention when the @-mention is only in quoted text", async () => {
    const quoted = ACCUMULATED_REASON_EML.replace(
      `\n${QA_COMMENT_OPENING}`,
      `\n> @${RECIPIENT_LOGIN} asked for a retest\n\n${QA_COMMENT_OPENING}`,
    ).replace(
      `<p dir="auto">${QA_COMMENT_OPENING}`,
      `<blockquote><p>@${RECIPIENT_LOGIN} asked for a retest</p></blockquote><p dir="auto">${QA_COMMENT_OPENING}`,
    );
    const email = await parseStoredEmail(quoted);

    expect(email.body).toContain(`> @${RECIPIENT_LOGIN}`);
    expect(detectGithubUserMention(email, RECIPIENT_LOGIN)).toBeNull();
  });
});
