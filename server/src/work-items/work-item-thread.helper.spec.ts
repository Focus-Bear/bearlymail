import type { Repository } from "typeorm";

import type { EmailThread } from "../database/entities/email-thread.entity";
import { updateThreadCategoryWithPrecedence } from "../emails/category-precedence.helper";
import {
  WORK_ITEM_ALIGNED_EXPLANATION,
  WORK_ITEM_CATEGORY_SOURCE,
  WORK_ITEM_EVENTS,
} from "./work-item.constants";
import { fingerprintWorkItemKey } from "./work-item-extractor";
import {
  alignWorkItemCategory,
  assignWorkItemToThread,
} from "./work-item-thread.helper";

jest.mock("../emails/category-precedence.helper", () => ({
  ...jest.requireActual("../emails/category-precedence.helper"),
  updateThreadCategoryWithPrecedence: jest.fn(),
}));

const updateWithPrecedenceMock =
  updateThreadCategoryWithPrecedence as jest.Mock;

const USER_ID = "user-1";
const PR_KEY = fingerprintWorkItemKey("github:acme/widgets#42");
const ISSUE_KEY = fingerprintWorkItemKey("github:acme/widgets#7");
const PR_TITLE_ALIAS = fingerprintWorkItemKey(
  "github:acme/widgets:title:add a widget",
);
const RECEIVED_AT = new Date("2026-12-03T09:00:00Z");

const PR_OPENED = {
  from: "octocat <notifications@github.com>",
  subject: "[acme/widgets] Add a widget (PR #42)",
  body: "Fixes #7\n\nYou can view, comment on, or merge this pull request online at: https://github.com/acme/widgets/pull/42",
  receivedAt: RECEIVED_AT,
};

const REVIEW_REQUEST = {
  ...PR_OPENED,
  subject: "Re: [acme/widgets] Add a widget (PR #42)",
  body: "@octocat requested your review on: #42 Add a widget.\n\nYou are receiving this because your review was requested.",
};

interface GroupRow {
  id: string;
  categoryId: string | null;
  categorySource: string | null;
  lastReceivedAt: Date;
}

function buildRepository(options: {
  existingRelated?: { workItemKey: string } | null;
  existingAliased?: { workItemKey: string } | null;
  existingRelatedItems?: { workItemKey: string }[];
  thread?: { id: string; userId: string; workItemKey: string | null } | null;
  group?: GroupRow[];
  mentionedSibling?: { id: string; githubMentionedAt: Date } | null;
}) {
  const getRawMany = jest.fn().mockResolvedValue(options.group ?? []);
  const builder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getRawMany,
  };
  const findOne = jest.fn().mockImplementation(
    ({
      where,
    }: {
      where: {
        id?: string;
        workItemAliasKey?: string;
        githubMentionedAt?: unknown;
      };
    }) => {
      if (where.githubMentionedAt) {
        return Promise.resolve(options.mentionedSibling ?? null);
      }
      if (where.id) {
        return Promise.resolve(options.thread ?? null);
      }
      return Promise.resolve(
        where.workItemAliasKey
          ? (options.existingAliased ?? null)
          : (options.existingRelated ?? null),
      );
    },
  );
  const find = jest
    .fn()
    .mockResolvedValue(
      options.existingRelatedItems ??
        (options.existingRelated ? [options.existingRelated] : []),
    );
  const emailUpdate = jest.fn().mockResolvedValue({ affected: 1 });
  const repository = {
    find,
    findOne,
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: jest.fn().mockReturnValue(builder),
    manager: {
      getRepository: jest.fn().mockReturnValue({ update: emailUpdate }),
    },
    emailUpdate,
  };
  return {
    repository: repository as unknown as Repository<EmailThread>,
    mocks: repository,
  };
}

function freshThread(
  overrides: Partial<EmailThread> = {},
): Pick<
  EmailThread,
  "id" | "userId" | "workItemKey" | "workItemAliasKey" | "githubMentionedAt"
> {
  return {
    id: "thread-pr",
    userId: USER_ID,
    workItemKey: null,
    workItemAliasKey: null,
    githubMentionedAt: null,
    ...overrides,
  };
}

describe("assignWorkItemToThread", () => {
  const originalFlag = process.env.WORK_ITEM_GROUPING_ENABLED;
  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.WORK_ITEM_GROUPING_ENABLED;
    } else {
      process.env.WORK_ITEM_GROUPING_ENABLED = originalFlag;
    }
  });

  it("tags a new thread with its own item when no related item is known", async () => {
    const { repository, mocks } = buildRepository({ existingRelated: null });

    const key = await assignWorkItemToThread(
      repository,
      freshThread(),
      PR_OPENED,
    );

    expect(key).toBe(PR_KEY);
    expect(mocks.update).toHaveBeenCalledWith(
      { id: "thread-pr" },
      { workItemKey: PR_KEY, workItemAliasKey: PR_TITLE_ALIAS },
    );
  });

  it("joins the issue a PR closes when that issue is already in the mailbox", async () => {
    const { repository } = buildRepository({
      existingRelated: { workItemKey: ISSUE_KEY },
    });

    const key = await assignWorkItemToThread(
      repository,
      freshThread(),
      PR_OPENED,
    );

    expect(key).toBe(ISSUE_KEY);
  });

  it("never re-keys a thread that already belongs to an item", async () => {
    const { repository, mocks } = buildRepository({});

    const key = await assignWorkItemToThread(
      repository,
      freshThread({ workItemKey: ISSUE_KEY, workItemAliasKey: PR_TITLE_ALIAS }),
      PR_OPENED,
    );

    expect(key).toBe(ISSUE_KEY);
    expect(mocks.update).not.toHaveBeenCalledWith(
      { id: "thread-pr" },
      expect.anything(),
    );
  });

  it("releases a hand-set category on the item when a new notification arrives", async () => {
    const { repository, mocks } = buildRepository({});

    await assignWorkItemToThread(
      repository,
      freshThread({ workItemKey: PR_KEY, workItemAliasKey: PR_TITLE_ALIAS }),
      REVIEW_REQUEST,
    );

    expect(mocks.update).toHaveBeenCalledWith(
      { userId: USER_ID, workItemKey: PR_KEY, categorySource: "user" },
      { categorySource: WORK_ITEM_CATEGORY_SOURCE },
    );
  });

  it("leaves mail from people untouched", async () => {
    const { repository, mocks } = buildRepository({});

    const key = await assignWorkItemToThread(repository, freshThread(), {
      from: "A Person <person@example.com>",
      subject: "Lunch?",
      body: "",
      receivedAt: RECEIVED_AT,
    });

    expect(key).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("stays its own item when the PR fixes several issues the mailbox already holds", async () => {
    const { repository } = buildRepository({
      existingRelatedItems: [
        { workItemKey: ISSUE_KEY },
        { workItemKey: fingerprintWorkItemKey("github:acme/widgets#8") },
      ],
    });

    const key = await assignWorkItemToThread(repository, freshThread(), {
      ...PR_OPENED,
      body: `Fixes #7\nFixes #8\n${PR_OPENED.body}`,
    });

    expect(key).toBe(PR_KEY);
  });

  it("still joins the one issue when two threads of it are known", async () => {
    const { repository } = buildRepository({
      existingRelatedItems: [
        { workItemKey: ISSUE_KEY },
        { workItemKey: ISSUE_KEY },
      ],
    });

    expect(
      await assignWorkItemToThread(repository, freshThread(), PR_OPENED),
    ).toBe(ISSUE_KEY);
  });

  it("adopts Actions runs that arrived before the PR's first notification", async () => {
    const { repository, mocks } = buildRepository({});

    await assignWorkItemToThread(repository, freshThread(), PR_OPENED);

    expect(mocks.update).toHaveBeenCalledWith(
      { userId: USER_ID, workItemKey: PR_TITLE_ALIAS },
      { workItemKey: PR_KEY },
    );
  });

  it("joins a PR's Actions run email to the PR through its title", async () => {
    const { repository, mocks } = buildRepository({
      existingAliased: { workItemKey: PR_KEY },
    });

    const key = await assignWorkItemToThread(repository, freshThread(), {
      from: "Someone <notifications@github.com>",
      subject:
        "[acme/widgets] PR run failed: Unit Tests - Add a widget (abc1234)",
      body: "Unit Tests workflow run",
      receivedAt: RECEIVED_AT,
    });

    expect(key).toBe(PR_KEY);
    expect(mocks.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, workItemAliasKey: PR_TITLE_ALIAS },
      }),
    );
  });

  it("records the event each saved notification reports", async () => {
    const { repository, mocks } = buildRepository({});

    await assignWorkItemToThread(
      repository,
      freshThread({ workItemKey: PR_KEY, workItemAliasKey: PR_TITLE_ALIAS }),
      { ...REVIEW_REQUEST, id: "email-9" },
    );

    expect(mocks.emailUpdate).toHaveBeenCalledWith(
      { id: "email-9" },
      { workItemEvent: WORK_ITEM_EVENTS.REVIEW_REQUESTED },
    );
  });

  it("does nothing when the kill switch is off", async () => {
    process.env.WORK_ITEM_GROUPING_ENABLED = "false";
    const { repository, mocks } = buildRepository({});

    expect(
      await assignWorkItemToThread(repository, freshThread(), PR_OPENED),
    ).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("carries an open GitHub mention on the item onto the thread that now stands for it", async () => {
    const mentionedAt = new Date("2026-12-02T09:00:00Z");
    const { repository, mocks } = buildRepository({
      mentionedSibling: {
        id: "thread-comment",
        githubMentionedAt: mentionedAt,
      },
    });
    const thread = freshThread({
      id: "thread-ci",
      workItemKey: PR_KEY,
      workItemAliasKey: PR_TITLE_ALIAS,
    });

    await assignWorkItemToThread(repository, thread, REVIEW_REQUEST);

    expect(mocks.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: USER_ID,
          workItemKey: PR_KEY,
          isArchived: false,
        }),
      }),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      { id: "thread-ci" },
      { githubMentionedAt: mentionedAt },
    );
    expect(thread.githubMentionedAt).toEqual(mentionedAt);
  });

  it("keeps a thread's own GitHub mention and skips the lookup", async () => {
    const ownMention = new Date("2026-12-03T08:00:00Z");
    const { repository, mocks } = buildRepository({
      mentionedSibling: {
        id: "thread-comment",
        githubMentionedAt: new Date("2026-12-02T09:00:00Z"),
      },
    });

    await assignWorkItemToThread(
      repository,
      freshThread({
        workItemKey: PR_KEY,
        workItemAliasKey: PR_TITLE_ALIAS,
        githubMentionedAt: ownMention,
      }),
      REVIEW_REQUEST,
    );

    expect(mocks.update).not.toHaveBeenCalledWith(
      { id: "thread-pr" },
      expect.objectContaining({ githubMentionedAt: expect.anything() }),
    );
  });

  it("leaves the thread alone when no open thread of the item is mentioned", async () => {
    const { repository, mocks } = buildRepository({ mentionedSibling: null });

    await assignWorkItemToThread(
      repository,
      freshThread({ workItemKey: PR_KEY, workItemAliasKey: PR_TITLE_ALIAS }),
      REVIEW_REQUEST,
    );

    expect(mocks.update).not.toHaveBeenCalledWith(
      { id: "thread-pr" },
      expect.objectContaining({ githubMentionedAt: expect.anything() }),
    );
  });
});

describe("alignWorkItemCategory", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    updateWithPrecedenceMock.mockResolvedValue(1);
  });

  it("files three notifications about one issue under the newest one's category", async () => {
    const { repository } = buildRepository({
      thread: { id: "thread-ci", userId: USER_ID, workItemKey: ISSUE_KEY },
      group: [
        {
          id: "thread-issue",
          categoryId: "cat-issues",
          categorySource: "rule",
          lastReceivedAt: new Date("2026-12-01T09:00:00Z"),
        },
        {
          id: "thread-pr",
          categoryId: "cat-prs",
          categorySource: "priority",
          lastReceivedAt: new Date("2026-12-02T09:00:00Z"),
        },
        {
          id: "thread-ci",
          categoryId: "cat-ci",
          categorySource: "rule",
          lastReceivedAt: RECEIVED_AT,
        },
      ],
    });
    updateWithPrecedenceMock.mockResolvedValue(2);

    const moved = await alignWorkItemCategory(repository, "thread-ci");

    expect(moved).toBe(2);
    expect(updateWithPrecedenceMock).toHaveBeenCalledWith(repository, {
      where: { userId: USER_ID },
      whereIdIn: ["thread-issue", "thread-pr"],
      source: WORK_ITEM_CATEGORY_SOURCE,
      set: {
        categoryId: "cat-ci",
        categorySource: WORK_ITEM_CATEGORY_SOURCE,
        categoryDecisionProvider: null,
        categoryExplanation: WORK_ITEM_ALIGNED_EXPLANATION,
        protoCategoryId: null,
      },
    });
  });

  it("skips threads that are not part of any item", async () => {
    const { repository, mocks } = buildRepository({
      thread: { id: "thread-1", userId: USER_ID, workItemKey: null },
    });

    expect(await alignWorkItemCategory(repository, "thread-1")).toBe(0);
    expect(mocks.createQueryBuilder).not.toHaveBeenCalled();
    expect(updateWithPrecedenceMock).not.toHaveBeenCalled();
  });

  it("does not move anything while no thread of the item has a category", async () => {
    const { repository } = buildRepository({
      thread: { id: "thread-pr", userId: USER_ID, workItemKey: PR_KEY },
      group: [
        {
          id: "thread-pr",
          categoryId: null,
          categorySource: null,
          lastReceivedAt: RECEIVED_AT,
        },
      ],
    });

    expect(await alignWorkItemCategory(repository, "thread-pr")).toBe(0);
    expect(updateWithPrecedenceMock).not.toHaveBeenCalled();
  });
});
