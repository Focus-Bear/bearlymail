import { PHISHING_THREAD_MESSAGE_PREFIX } from "../constants/phishing.constants";
import { EMPTY_PHISHING_SIGNALS } from "./phishing-detection.service";
import {
  buildPhishingCheckInput,
  PhishingThreadEmail,
} from "./phishing-thread-input";

// Made-up people and domains: the user invited a reviewer to their own portal.
const USER_ADDRESS = "sam.owner@owner-example.com";
const CONTACT_ADDRESS = "dana@uni-example.edu";
const PORTAL_HOST = "review-portal.owner-example.workers.dev";
const PORTAL_URL = `https://${PORTAL_HOST}/login`;
const PORTAL_PASSWORD = "Tulip-Garden-42"; // gitleaks:allow (made-up fixture login)
const HARVESTING_HOST = "m365-account-verify.example-login.top";
const HARVESTING_URL = `https://${HARVESTING_HOST}/confirm`;
const SUBJECT = "Reviewer access for the literature review";
const ATTRIBUTION = `On Mon, 28 Dec 2026 at 10:00, Sam Owner <${USER_ADDRESS}> wrote:`;

const USER_INVITATION_TEXT = [
  "Hi Dana,",
  "",
  `Here is the review portal: ${PORTAL_URL}`,
  "Username: dana",
  `Password: ${PORTAL_PASSWORD}`,
  "Please enter your password on first sign-in to verify your account.",
].join("\n");

const userInvitation: PhishingThreadEmail = {
  from: `Sam Owner <${USER_ADDRESS}>`,
  fromName: "Sam Owner",
  subject: SUBJECT,
  body: USER_INVITATION_TEXT,
  htmlBody: `<div>Hi Dana,</div><div>Here is the review portal: <a href="${PORTAL_URL}">${PORTAL_URL}</a></div><div>Username: dana<br>Password: ${PORTAL_PASSWORD}</div><div>Please enter your password on first sign-in to verify your account.</div>`,
};

const quotedLines = (text: string) =>
  text
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

function contactReply(
  ownText: string,
  quote: { body: string; htmlBody: string | null },
): PhishingThreadEmail {
  return {
    from: CONTACT_ADDRESS,
    fromName: "Dana Reviewer",
    subject: `Re: ${SUBJECT}`,
    body: `${ownText}\n\n${quote.body}`,
    htmlBody:
      quote.htmlBody === null
        ? null
        : `<div dir="ltr">${ownText}</div>${quote.htmlBody}`,
  };
}

const QUOTE_STYLES: Array<[string, { body: string; htmlBody: string | null }]> =
  [
    [
      "a Gmail reply",
      {
        body: `${ATTRIBUTION}\n${quotedLines(USER_INVITATION_TEXT)}`,
        htmlBody: `<div class="gmail_quote gmail_quote_container"><div class="gmail_attr">${ATTRIBUTION}</div><blockquote class="gmail_quote">${userInvitation.htmlBody}</blockquote></div>`,
      },
    ],
    [
      "an Outlook reply",
      {
        body: `From: Sam Owner <${USER_ADDRESS}>\nSent: Monday, 28 December 2026 10:00\nTo: Dana Reviewer <${CONTACT_ADDRESS}>\nSubject: ${SUBJECT}\n\n${USER_INVITATION_TEXT}`,
        htmlBody: `<div id="divRplyFwdMsg"><b>From:</b> Sam Owner</div><div>${userInvitation.htmlBody}</div>`,
      },
    ],
    [
      "a plain-text reply quoting with > only",
      { body: quotedLines(USER_INVITATION_TEXT), htmlBody: null },
    ],
  ];

const THANKS =
  "Thanks Sam, I managed to log in and will start screening this week.";

describe("buildPhishingCheckInput", () => {
  describe("a reply quoting the user's own portal link and login", () => {
    it.each(QUOTE_STYLES)(
      "is judged on the contact's words alone (%s)",
      (_style, quote) => {
        const { emailBody, phishingSignals } = buildPhishingCheckInput(
          [userInvitation, contactReply(THANKS, quote)],
          USER_ADDRESS,
        );

        expect(emailBody).toContain("I managed to log in");
        expect(emailBody).not.toContain(PORTAL_HOST);
        expect(emailBody).not.toContain(PORTAL_PASSWORD);
        expect(phishingSignals.hasDomainMismatch).toBe(false);
        expect(phishingSignals.linkedDomains).not.toContain(PORTAL_HOST);
        expect(phishingSignals.suspiciousKeywords).toEqual([]);
        expect(phishingSignals.redFlags).toEqual([]);
        expect(phishingSignals.deterministicVerdict).toBeNull();
      },
    );

    it("tells the model the user wrote in the thread and which links they shared", () => {
      const [, gmailQuote] = QUOTE_STYLES[0];
      const { phishingSignals } = buildPhishingCheckInput(
        [userInvitation, contactReply(THANKS, gmailQuote)],
        USER_ADDRESS,
      );

      expect(phishingSignals.userMessageCount).toBe(1);
      expect(phishingSignals.userSharedLinkDomains).toEqual([PORTAL_HOST]);
      expect(phishingSignals.senderDomain).toBe("uni-example.edu");
    });

    it("trusts the user's link when the contact pastes it back in their own words", () => {
      const { phishingSignals } = buildPhishingCheckInput(
        [
          userInvitation,
          contactReply(`Is ${PORTAL_URL} the right address?`, {
            body: "",
            htmlBody: null,
          }),
        ],
        USER_ADDRESS,
      );

      expect(phishingSignals.hasDomainMismatch).toBe(false);
      expect(phishingSignals.linkedDomains).not.toContain(PORTAL_HOST);
    });
  });

  describe("the user's own messages", () => {
    it("are never judged: a thread only the user wrote in has nothing to check", () => {
      expect(buildPhishingCheckInput([userInvitation], USER_ADDRESS)).toEqual({
        emailBody: null,
        phishingSignals: EMPTY_PHISHING_SIGNALS,
      });
    });

    it("are left out of a thread's text, however the address is written", () => {
      const userFollowUp: PhishingThreadEmail = {
        ...userInvitation,
        from: USER_ADDRESS.toUpperCase(),
        body: `Reminder: the password is ${PORTAL_PASSWORD}`,
        htmlBody: null,
      };
      const { emailBody } = buildPhishingCheckInput(
        [
          userInvitation,
          contactReply(THANKS, QUOTE_STYLES[0][1]),
          userFollowUp,
        ],
        USER_ADDRESS,
      );

      expect(emailBody).not.toContain(PORTAL_PASSWORD);
      expect(emailBody).not.toContain("Sam Owner");
    });
  });

  describe("real phishing", () => {
    it("still flags a stranger's email whose link does not match the sender", () => {
      const stranger: PhishingThreadEmail = {
        from: "security@acme-payments-example.com",
        fromName: "Acme Payments",
        subject: "Action required",
        body: `Your account has been suspended. Verify your account at ${HARVESTING_URL} immediately.`,
      };

      const { emailBody, phishingSignals } = buildPhishingCheckInput(
        [stranger],
        USER_ADDRESS,
      );

      expect(emailBody).toContain(HARVESTING_URL);
      expect(phishingSignals.hasDomainMismatch).toBe(true);
      expect(phishingSignals.linkedDomains).toContain(HARVESTING_HOST);
      expect(phishingSignals.suspiciousKeywords).toEqual(
        expect.arrayContaining(["verify account/identity", "urgency language"]),
      );
      expect(phishingSignals.userMessageCount).toBe(0);
    });

    it("still judges a new credential link from a known contact's account in the user's thread", () => {
      const compromisedReply = contactReply(
        `Before I can share the results, confirm your password here or your files will be deleted: ${HARVESTING_URL}`,
        QUOTE_STYLES[0][1],
      );

      const { emailBody, phishingSignals } = buildPhishingCheckInput(
        [userInvitation, compromisedReply],
        USER_ADDRESS,
      );

      expect(emailBody).toContain(HARVESTING_URL);
      expect(phishingSignals.hasDomainMismatch).toBe(true);
      expect(phishingSignals.linkedDomains).toEqual([HARVESTING_HOST]);
      expect(phishingSignals.suspiciousKeywords).toContain(
        "confirm account/identity",
      );
      expect(phishingSignals.userMessageCount).toBe(1);
    });

    it("keeps the quoted history of a thread's first message, which has nothing real to quote", () => {
      const fakeReplyChain: PhishingThreadEmail = {
        from: "accounts@vendor-example.com",
        subject: "RE: Overdue invoice",
        body: `Please see below.\n\nOn Fri, 25 Dec 2026, Finance <finance@vendor-example.com> wrote:\n> Pay the overdue invoice at ${HARVESTING_URL}`,
      };

      const { emailBody, phishingSignals } = buildPhishingCheckInput(
        [fakeReplyChain],
        USER_ADDRESS,
      );

      expect(phishingSignals.linkedDomains).toContain(HARVESTING_HOST);
      expect(phishingSignals.hasDomainMismatch).toBe(true);
      expect(emailBody).toContain("Please see below");
    });

    it("does not vouch for a phishing link the user quoted when asking about it", () => {
      const phishing: PhishingThreadEmail = {
        from: "it-desk@helpdesk-example.net",
        subject: "Mailbox full",
        body: `Your mailbox is full. Sign in at ${HARVESTING_URL} to keep receiving mail.`,
      };
      const userQuestion: PhishingThreadEmail = {
        from: USER_ADDRESS,
        subject: "Re: Mailbox full",
        body: `Is this legit?\n\nOn Tue, 29 Dec 2026, IT Desk wrote:\n> Sign in at ${HARVESTING_URL}`,
      };

      const { phishingSignals } = buildPhishingCheckInput(
        [phishing, userQuestion],
        USER_ADDRESS,
      );

      expect(phishingSignals.userSharedLinkDomains).toEqual([]);
      expect(phishingSignals.hasDomainMismatch).toBe(true);
      expect(phishingSignals.linkedDomains).toContain(HARVESTING_HOST);
    });
  });

  it("lists the others' messages newest first, labelled by sender", () => {
    const earlier: PhishingThreadEmail = {
      from: "lee@uni-example.edu",
      fromName: "Lee Coauthor",
      subject: SUBJECT,
      body: "Adding Dana to this thread.",
    };

    const { emailBody } = buildPhishingCheckInput(
      [earlier, userInvitation, contactReply(THANKS, QUOTE_STYLES[0][1])],
      USER_ADDRESS,
    );

    expect(
      emailBody?.startsWith(
        `${PHISHING_THREAD_MESSAGE_PREFIX}Dana Reviewer <${CONTACT_ADDRESS}>]`,
      ),
    ).toBe(true);
    expect(emailBody).toContain(
      `${PHISHING_THREAD_MESSAGE_PREFIX}Lee Coauthor <lee@uni-example.edu>]`,
    );
    expect(emailBody!.indexOf("I managed to log in")).toBeLessThan(
      emailBody!.indexOf("Adding Dana"),
    );
  });
});
