import type { CategoryShortlister } from "../shared/email-intelligence/category.types";
import type { CategoryModelClient } from "./llm-categorise-summary";
import {
  chooseEmailCategory,
  NO_USER_CATEGORIES_EXPLANATION,
} from "./priority-category-step";

const EMAIL = {
  from: "bryan@example.com",
  fromName: "Bryan",
  subject: "Help Needed with Account Access",
};
const BODY = "I can't log in to the app — please help me regain access.";
const OTHER = "Other";

function buildDeps(client: CategoryModelClient) {
  const shortlist: CategoryShortlister = {
    isShortlistEnabled: () => false,
    getShortlistWithMeta: jest.fn(),
  };
  return {
    llmCoreService: client,
    categoryShortlistService: shortlist,
    logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
  };
}

describe("chooseEmailCategory", () => {
  it("does not ask any model to choose when the user has no categories yet", async () => {
    const client = {
      generateText: jest.fn(),
      categoriseWithJev: jest.fn(),
    };

    const chosen = await chooseEmailCategory(buildDeps(client), {
      email: EMAIL,
      userContext: { emailCategories: [], protoCategories: [] },
      cleanedBody: BODY,
    });

    expect(client.categoriseWithJev).not.toHaveBeenCalled();
    expect(client.generateText).not.toHaveBeenCalled();
    expect(chosen.categoryFields.category).toBe(OTHER);
    expect(chosen.categoryFields.categoryExplanation).toBe(
      NO_USER_CATEGORIES_EXPLANATION,
    );
    expect(chosen.modelUnavailable).toBe(false);
  });

  it("offers Jev exactly the user's own categories", async () => {
    const userCategories = [
      { name: "🔐 Login & Access", description: "Can't sign in" },
      { name: "💳 Billing & Refunds", description: "Charges and refunds" },
    ];
    const client = {
      generateText: jest.fn(),
      categoriseWithJev: jest.fn().mockResolvedValue({
        categoryNumber: 1,
        categoryName: "🔐 Login & Access",
        categoryConfidence: "HIGH",
        reasoning: 'Jev selected "🔐 Login & Access" (choice confidence 95%).',
      }),
    };

    const chosen = await chooseEmailCategory(buildDeps(client), {
      email: EMAIL,
      userContext: { emailCategories: userCategories },
      cleanedBody: BODY,
    });

    expect(client.categoriseWithJev).toHaveBeenCalledWith(
      expect.objectContaining({ categories: userCategories }),
      expect.any(Function),
      expect.any(Function),
    );
    expect(chosen.categoryFields.category).toBe("🔐 Login & Access");
  });

  describe("when the categoriser picks a suggested (proto) category", () => {
    const realCategories = [
      { name: "🔐 Login & Access", description: "Can't sign in" },
      { name: "💳 Billing & Refunds", description: "Charges and refunds" },
    ];
    const protoCategories = [
      { name: "🧑‍💻 Account Help", description: "Account questions" },
    ];
    const userContext = { emailCategories: realCategories, protoCategories };
    const protoPick = {
      categoryNumber: 3,
      categoryName: "🧑‍💻 Account Help",
      categoryConfidence: "HIGH",
      reasoning: "Jev selected the suggestion.",
    };

    function buildClient(secondLook: object) {
      return {
        generateText: jest
          .fn()
          .mockResolvedValue(JSON.stringify({ result: secondLook })),
        categoriseWithJev: jest.fn().mockResolvedValue(protoPick),
      };
    }

    it("files the email under a real category that covers it", async () => {
      const client = buildClient({
        existingCategoryNumber: 1,
        protoCategorySuggestion: null,
        reasoning: "A sign-in problem fits Login & Access.",
      });

      const chosen = await chooseEmailCategory(buildDeps(client), {
        email: EMAIL,
        userContext,
        cleanedBody: BODY,
      });

      expect(chosen.categoryFields.category).toBe("🔐 Login & Access");
      expect(chosen.categoryFields.categoryNumber).toBe(1);
      expect(chosen.assignedCategory).toEqual(realCategories[0]);
    });

    it("shows the second look only the real categories", async () => {
      const client = buildClient({
        existingCategoryNumber: 0,
        protoCategorySuggestion: null,
      });

      await chooseEmailCategory(buildDeps(client), {
        email: EMAIL,
        userContext,
        cleanedBody: BODY,
      });

      const { prompt } = client.generateText.mock.calls[0][0];
      expect(prompt).toContain("🔐 Login & Access");
      expect(prompt).not.toContain("🧑‍💻 Account Help");
    });

    it("keeps the suggested category when no real category covers the email", async () => {
      const client = buildClient({
        existingCategoryNumber: 0,
        protoCategorySuggestion: {
          name: "🧑‍💻 Account Questions",
          description: "Account questions",
          reasoning: "Neither Login & Access nor Billing & Refunds fits.",
        },
      });

      const chosen = await chooseEmailCategory(buildDeps(client), {
        email: EMAIL,
        userContext,
        cleanedBody: BODY,
      });

      expect(chosen.categoryFields.category).toBe("🧑‍💻 Account Help");
      expect(chosen.categoryFields.protoCategorySuggestion).toBeUndefined();
    });

    it("keeps the suggested category when the second look is unavailable", async () => {
      const client = {
        generateText: jest.fn().mockRejectedValue(new Error("provider down")),
        categoriseWithJev: jest.fn().mockResolvedValue(protoPick),
      };

      const chosen = await chooseEmailCategory(buildDeps(client), {
        email: EMAIL,
        userContext,
        cleanedBody: BODY,
      });

      expect(chosen.categoryFields.category).toBe("🧑‍💻 Account Help");
    });
  });

  it("takes no second look when the categoriser picks a real category", async () => {
    const client = {
      generateText: jest.fn(),
      categoriseWithJev: jest.fn().mockResolvedValue({
        categoryNumber: 1,
        categoryName: "🔐 Login & Access",
        categoryConfidence: "HIGH",
        reasoning: "Jev selected Login & Access.",
      }),
    };

    await chooseEmailCategory(buildDeps(client), {
      email: EMAIL,
      userContext: {
        emailCategories: [{ name: "🔐 Login & Access" }],
        protoCategories: [{ name: "🧑‍💻 Account Help" }],
      },
      cleanedBody: BODY,
    });

    expect(client.generateText).not.toHaveBeenCalled();
  });
});
