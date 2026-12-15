import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import { findEmailsWithChangedRuleCategory } from "./rule-category-change.helper";

const USER_ID = "user-1";
const BUG_REPORTS = "category-bug-reports";
const QA_PASSED = "category-qa-passed";

function makeEmail(id: string, emailThreadId: string | null): Email {
  return {
    id,
    emailThreadId,
    from: "notifications@github.com",
    subject: "Re: [Focus-Bear/Mac-App] Issue #2056",
    body: "Test Environment\nApp Version: 3.36.598\nQA Status Pass",
  } as unknown as Email;
}

function makeThread(
  id: string,
  overrides: Partial<EmailThread> = {},
): EmailThread {
  return {
    id,
    categoryId: BUG_REPORTS,
    categorySource: "priority",
    prioritySource: "llm",
    ...overrides,
  } as unknown as EmailThread;
}

function rulesMatching(categoryId: string | null) {
  return {
    loadRuleEvaluationSet: jest.fn().mockResolvedValue({}),
    peekMatchingRuleWithTrace: jest.fn().mockResolvedValue({
      match: categoryId ? { categoryId, categoryName: "QA passed" } : null,
    }),
  };
}

async function changedIds(
  rules: ReturnType<typeof rulesMatching>,
  emails: Email[],
  threads: EmailThread[],
): Promise<string[]> {
  const changed = await findEmailsWithChangedRuleCategory(rules as never, {
    userId: USER_ID,
    emails,
    threadsById: new Map(threads.map((thread) => [thread.id, thread])),
    githubSignals: new Map(),
  });
  return [...changed];
}

describe("findEmailsWithChangedRuleCategory", () => {
  it("flags an email whose matching rule files it in a different category", async () => {
    const ids = await changedIds(
      rulesMatching(QA_PASSED),
      [makeEmail("email-1", "thread-1")],
      [makeThread("thread-1")],
    );

    expect(ids).toEqual(["email-1"]);
  });

  it("ignores a rule that agrees with the stored category", async () => {
    const ids = await changedIds(
      rulesMatching(BUG_REPORTS),
      [makeEmail("email-1", "thread-1")],
      [makeThread("thread-1")],
    );

    expect(ids).toEqual([]);
  });

  it("ignores emails no rule matches", async () => {
    const ids = await changedIds(
      rulesMatching(null),
      [makeEmail("email-1", "thread-1")],
      [makeThread("thread-1")],
    );

    expect(ids).toEqual([]);
  });

  it("never overrides a category the user set by hand", async () => {
    const rules = rulesMatching(QA_PASSED);
    const ids = await changedIds(
      rules,
      [makeEmail("email-1", "thread-1")],
      [makeThread("thread-1", { categorySource: "user" })],
    );

    expect(ids).toEqual([]);
    expect(rules.loadRuleEvaluationSet).not.toHaveBeenCalled();
  });

  it("skips never-scored threads, which bypass triage anyway, without loading rules", async () => {
    const rules = rulesMatching(QA_PASSED);
    const ids = await changedIds(
      rules,
      [makeEmail("email-1", "thread-1"), makeEmail("email-2", null)],
      [makeThread("thread-1", { prioritySource: null })],
    );

    expect(ids).toEqual([]);
    expect(rules.loadRuleEvaluationSet).not.toHaveBeenCalled();
  });

  it("loads the rules once for the whole batch", async () => {
    const rules = rulesMatching(QA_PASSED);
    await changedIds(
      rules,
      [makeEmail("email-1", "thread-1"), makeEmail("email-2", "thread-2")],
      [makeThread("thread-1"), makeThread("thread-2")],
    );

    expect(rules.loadRuleEvaluationSet).toHaveBeenCalledTimes(1);
    expect(rules.peekMatchingRuleWithTrace).toHaveBeenCalledTimes(2);
  });
});
