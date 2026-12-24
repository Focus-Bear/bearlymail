import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";

import { GMAIL_LABELS } from "../constants/email-labels";
import { SENT_EMAILS } from "../constants/sent-emails.constants";
import { Email } from "../database/entities/email.entity";
import { UsersService } from "../users/users.service";
import { computeEmailHmac } from "../utils/hmac-email";
import { EmailSentService } from "./email-sent.service";
import { EmailStatusService } from "./email-status.service";

const ALICE_ID = "user-alice";
const BOB_ID = "user-bob";
const ALICE_LOGIN = "alice@example.com";
const ALICE_WORK = "alice@work.example";
const BOB_LOGIN = "bob@example.com";
const OUTSIDER = "carol@elsewhere.example";

interface StoredEmail {
  id: string;
  userId: string;
  threadId: string;
  to: string;
  subject: string;
  summary: string | null;
  body: string;
  labels: string[];
  receivedAt: Date;
  senderEmailHmac: string;
  sentByAutoResponder: boolean;
}

function stored(
  overrides: Partial<StoredEmail> & Pick<StoredEmail, "id" | "userId">,
): StoredEmail {
  return {
    threadId: `thread-${overrides.id}`,
    to: OUTSIDER,
    subject: `Subject ${overrides.id}`,
    summary: null,
    body: `Body of ${overrides.id}`,
    labels: [GMAIL_LABELS.SENT],
    receivedAt: new Date("2026-12-01T10:00:00Z"),
    senderEmailHmac: computeEmailHmac(ALICE_LOGIN),
    sentByAutoResponder: false,
    ...overrides,
  };
}

/**
 * A query builder that applies the service's own parameters to an in-memory
 * table, so the tests exercise the user/sender scoping rather than echo it.
 */
function fakeQueryBuilder(table: StoredEmail[]) {
  const params: Record<string, unknown> = {};
  let skip = 0;
  let take = Number.POSITIVE_INFINITY;
  const qb = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn((_clause: string, values?: Record<string, unknown>) => {
      Object.assign(params, values);
      return qb;
    }),
    andWhere: jest.fn((_clause: string, values?: Record<string, unknown>) => {
      Object.assign(params, values);
      return qb;
    }),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn((count: number) => {
      skip = count;
      return qb;
    }),
    take: jest.fn((count: number) => {
      take = count;
      return qb;
    }),
    getMany: jest.fn(async () => {
      const senderHmacs = params.senderHmacs as string[];
      return table
        .filter((row) => row.userId === params.userId)
        .filter((row) => senderHmacs.includes(row.senderEmailHmac))
        .filter((row) => !row.sentByAutoResponder)
        .sort(
          (first, second) =>
            second.receivedAt.getTime() - first.receivedAt.getTime(),
        )
        .slice(skip, skip + take);
    }),
  };
  return qb;
}

describe("EmailSentService", () => {
  let service: EmailSentService;
  let table: StoredEmail[];
  const emailRepository = { createQueryBuilder: jest.fn() };
  const usersService = { findOneForAuth: jest.fn() };
  const emailStatusService = { getConnectedAccounts: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    table = [];
    emailRepository.createQueryBuilder.mockImplementation(() =>
      fakeQueryBuilder(table),
    );
    usersService.findOneForAuth.mockImplementation(async (id: string) =>
      id === ALICE_ID ? { id, email: ALICE_LOGIN } : { id, email: BOB_LOGIN },
    );
    emailStatusService.getConnectedAccounts.mockImplementation(
      async (id: string) =>
        id === ALICE_ID
          ? [{ id: "acc-1", email: `Alice <${ALICE_WORK}>` }]
          : [{ id: "acc-2", email: BOB_LOGIN }],
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailSentService,
        { provide: getRepositoryToken(Email), useValue: emailRepository },
        { provide: UsersService, useValue: usersService },
        { provide: EmailStatusService, useValue: emailStatusService },
      ],
    }).compile();
    service = module.get(EmailSentService);
  });

  const firstPage = { limit: SENT_EMAILS.DEFAULT_PAGE_SIZE, offset: 0 };

  it("returns the caller's sent mail from every one of their addresses, newest first", async () => {
    table.push(
      stored({
        id: "older",
        userId: ALICE_ID,
        receivedAt: new Date("2026-11-30T09:00:00Z"),
      }),
      stored({
        id: "newer-from-work",
        userId: ALICE_ID,
        senderEmailHmac: computeEmailHmac(ALICE_WORK),
        receivedAt: new Date("2026-12-02T09:00:00Z"),
      }),
    );

    const page = await service.getSentEmails(ALICE_ID, firstPage);

    expect(page.emails.map((email) => email.id)).toEqual([
      "newer-from-work",
      "older",
    ]);
    expect(page.hasMore).toBe(false);
  });

  it("never returns another user's mail, even mail sent from the caller's address", async () => {
    table.push(
      stored({ id: "alice-sent", userId: ALICE_ID }),
      // Bob's own copy of a message Alice sent him: same sender, different owner.
      stored({ id: "bob-copy-of-alice", userId: BOB_ID }),
      stored({
        id: "bob-sent",
        userId: BOB_ID,
        senderEmailHmac: computeEmailHmac(BOB_LOGIN),
      }),
    );

    const alicePage = await service.getSentEmails(ALICE_ID, firstPage);
    const bobPage = await service.getSentEmails(BOB_ID, firstPage);

    expect(alicePage.emails.map((email) => email.id)).toEqual(["alice-sent"]);
    expect(bobPage.emails.map((email) => email.id)).toEqual(["bob-sent"]);
  });

  it("leaves out received mail, auto-responses and stale drafts", async () => {
    table.push(
      stored({ id: "sent", userId: ALICE_ID }),
      stored({
        id: "received",
        userId: ALICE_ID,
        senderEmailHmac: computeEmailHmac(OUTSIDER),
        labels: [GMAIL_LABELS.INBOX],
      }),
      stored({ id: "auto", userId: ALICE_ID, sentByAutoResponder: true }),
      stored({ id: "draft", userId: ALICE_ID, labels: [GMAIL_LABELS.DRAFT] }),
    );

    const page = await service.getSentEmails(ALICE_ID, firstPage);

    expect(page.emails.map((email) => email.id)).toEqual(["sent"]);
  });

  it("pages with limit/offset and says when more remain", async () => {
    for (let day = 1; day <= 3; day += 1) {
      table.push(
        stored({
          id: `day-${day}`,
          userId: ALICE_ID,
          receivedAt: new Date(`2026-12-0${day}T09:00:00Z`),
        }),
      );
    }

    const first = await service.getSentEmails(ALICE_ID, {
      limit: 2,
      offset: 0,
    });
    const second = await service.getSentEmails(ALICE_ID, {
      limit: 2,
      offset: 2,
    });

    expect(first.emails.map((email) => email.id)).toEqual(["day-3", "day-2"]);
    expect(first.hasMore).toBe(true);
    expect(second.emails.map((email) => email.id)).toEqual(["day-1"]);
    expect(second.hasMore).toBe(false);
  });

  it("previews the summary when there is one, otherwise the start of the body", async () => {
    table.push(
      stored({
        id: "summarised",
        userId: ALICE_ID,
        summary: "Agreed the launch date",
        receivedAt: new Date("2026-12-02T09:00:00Z"),
      }),
      stored({
        id: "long-body",
        userId: ALICE_ID,
        body: `Hi Carol,\n\n${"word ".repeat(100)}`,
      }),
    );

    const page = await service.getSentEmails(ALICE_ID, firstPage);

    expect(page.emails[0].snippet).toBe("Agreed the launch date");
    expect(page.emails[1].snippet.startsWith("Hi Carol, word")).toBe(true);
    expect(page.emails[1].snippet).toHaveLength(SENT_EMAILS.SNIPPET_LENGTH);
  });

  it("returns nothing without querying when the user has no known address", async () => {
    usersService.findOneForAuth.mockResolvedValue(null);
    emailStatusService.getConnectedAccounts.mockResolvedValue([]);

    const page = await service.getSentEmails(ALICE_ID, firstPage);

    expect(page).toEqual({ emails: [], hasMore: false });
    expect(emailRepository.createQueryBuilder).not.toHaveBeenCalled();
  });
});
