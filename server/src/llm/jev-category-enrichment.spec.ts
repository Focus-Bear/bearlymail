import { Logger } from "@nestjs/common";

import { JEV_DECISION_PROVIDER } from "../constants/ai-decision-provider.constants";
import { LLMProvider } from "./llm.types";
import { categoriseWithEscalation } from "./llm-categorise-summary";
import { LLM_OP_SUGGEST_PROTO_CATEGORY } from "./llm-operations";

const PARAMS = {
  subject: "Rent notice",
  summary: "Rent increases next month",
  categories: [{ name: "Sales" }, { name: "🔧 GitHub PR Updates" }],
};
const OTHER = {
  categoryNumber: 0,
  categoryName: "Other",
  categoryConfidence: "HIGH" as const,
  reasoning: 'Jev selected "Other".',
};
const SUGGESTION = {
  name: "🏠 Housing",
  description: "Personal housing notices",
  reasoning: '"Sales" does not cover a rent notice.',
};
const logger = {
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
} as unknown as Logger;

describe("category selection and independent enrichment", () => {
  it("generates a suggestion only after an Other choice", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: {
            existingCategoryNumber: 0,
            protoCategorySuggestion: SUGGESTION,
          },
        }),
      ),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...OTHER,
      protoCategorySuggestion: SUGGESTION,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
    expect(client.generateText).toHaveBeenCalledWith(
      expect.objectContaining({ operation: LLM_OP_SUGGEST_PROTO_CATEGORY }),
      "gemini",
      undefined,
    );
  });

  it("retains Other when suggestion generation fails", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockRejectedValue(new Error("offline")),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...OTHER,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
  });

  it("files into an existing category the second look finds", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: {
            existingCategoryNumber: 2,
            protoCategorySuggestion: null,
            reasoning: "A release is a repository change.",
          },
        }),
      ),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      categoryNumber: 2,
      categoryName: "🔧 GitHub PR Updates",
      categoryConfidence: "MEDIUM",
      reasoning: "A release is a repository change.",
      decisionProvider: LLMProvider.GEMINI,
    });
  });

  it("keeps a one-off in Other without a suggestion", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: {
            existingCategoryNumber: 0,
            protoCategorySuggestion: null,
            reasoning: "An empty test message.",
          },
        }),
      ),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...OTHER,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
  });

  it("drops an inline suggestion the second look rejects", async () => {
    const inlineOther = {
      categoryNumber: 0,
      categoryName: "Other",
      categoryConfidence: "MEDIUM",
      reasoning: "Nothing fits.",
      protoCategorySuggestion: SUGGESTION,
    };
    const client = {
      generateText: jest
        .fn()
        .mockResolvedValueOnce(JSON.stringify({ result: inlineOther }))
        .mockResolvedValueOnce(JSON.stringify({ result: inlineOther }))
        .mockResolvedValueOnce(
          JSON.stringify({
            result: {
              existingCategoryNumber: 0,
              protoCategorySuggestion: null,
            },
          }),
        ),
    };
    const result = await categoriseWithEscalation(client, logger, {
      ...PARAMS,
      escalationModel: "strong-model",
    });
    expect(result?.categoryName).toBe("Other");
    expect(result?.protoCategorySuggestion).toBeUndefined();
    expect(client.generateText).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: LLM_OP_SUGGEST_PROTO_CATEGORY }),
      "gemini",
      undefined,
    );
  });

  it("keeps the verdict when the second look returns a malformed suggestion", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: { protoCategorySuggestion: { name: "x" } },
        }),
      ),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...OTHER,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
  });

  it("ignores an existing-category number outside the list", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(OTHER),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: {
            existingCategoryNumber: 9,
            protoCategorySuggestion: SUGGESTION,
          },
        }),
      ),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...OTHER,
      protoCategorySuggestion: SUGGESTION,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
  });

  it("avoids Gemini when Jev selected an existing category", async () => {
    const choice = { ...OTHER, categoryNumber: 1, categoryName: "Sales" };
    const client = {
      categoriseWithJev: jest.fn().mockResolvedValue(choice),
      generateText: jest.fn(),
    };
    expect(await categoriseWithEscalation(client, logger, PARAMS)).toEqual({
      ...choice,
      decisionProvider: JEV_DECISION_PROVIDER,
    });
    expect(client.generateText).not.toHaveBeenCalled();
  });

  it("uses Gemini on a failed Jev call and retains its result", async () => {
    const client = {
      categoriseWithJev: jest.fn().mockRejectedValue(new Error("offline")),
      generateText: jest.fn().mockResolvedValue(
        JSON.stringify({
          result: {
            categoryNumber: 1,
            categoryName: "Sales",
            categoryConfidence: "HIGH",
          },
        }),
      ),
    };
    expect(
      (await categoriseWithEscalation(client, logger, PARAMS))?.categoryName,
    ).toBe("Sales");
    expect(client.generateText).toHaveBeenCalledTimes(1);
  });
});
