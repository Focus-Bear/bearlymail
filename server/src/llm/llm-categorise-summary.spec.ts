import { Logger } from "@nestjs/common";

import { JEV_DECISION_PROVIDER } from "../constants/ai-decision-provider.constants";
import { JEV_ACCEPTED_AUDIT } from "../constants/jev.constants";
import type { JevAcceptedPick } from "./jev-category-client";
import { LLMProvider, LLMRequest } from "./llm.types";
import {
  categoriseFromSummary,
  type CategoriseFromSummaryParams,
  type CategoriseFromSummaryResult,
  categoriseOnlyWithEscalation as categoriseWithEscalation,
} from "./llm-categorise-summary";
import { LLM_OP_CATEGORISE_SUMMARY_JEV_AUDIT } from "./llm-operations";
import { getPrompt } from "./prompts";

// Isolate from filesystem/prompt loading
jest.mock("./prompts", () => ({
  getPrompt: jest.fn().mockReturnValue({
    prompt:
      "PROMPT Subject: {{subject}}, Sender: {{senderName}}, Summary: {{summary}}, Categories: {{categories}}",
    systemPrompt: "SYSTEM_PROMPT",
  }),
  renderPrompt: (template: string, vars: Record<string, string>) => {
    let res = template;
    for (const [key, val] of Object.entries(vars)) {
      res = res.replace(`{{${key}}}`, val);
    }
    return res;
  },
  UTILITY_PROMPT_IDS: {
    CATEGORISE_SUMMARY: "categorise_summary",
  },
}));

describe("categoriseFromSummary", () => {
  let generateText: jest.Mock;
  let logger: jest.Mocked<Logger>;

  beforeEach(() => {
    generateText = jest.fn();
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    } as unknown as jest.Mocked<Logger>;
  });

  const categories = [
    { name: "QA failed", description: "Issues that failed QA" },
    { name: "QA passed", description: "Issues that passed QA" },
  ];

  it("returns null if summary is empty or categories are empty", async () => {
    const result1 = await categoriseFromSummary(generateText, logger, {
      subject: "Test",
      summary: "",
      categories,
    });
    expect(result1).toBeNull();

    const result2 = await categoriseFromSummary(generateText, logger, {
      subject: "Test",
      summary: "This is a summary",
      categories: [],
    });
    expect(result2).toBeNull();
  });

  it("returns null if prompt configuration cannot be found", async () => {
    jest.mocked(getPrompt).mockReturnValueOnce(null);

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "Test",
      summary: "This is a summary",
      categories,
    });
    expect(result).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("categorise_summary prompt not found"),
    );
  });

  it("calls generateText with rendered prompt and parses a valid JSON response", async () => {
    generateText.mockResolvedValue(
      JSON.stringify({
        result: {
          categoryNumber: 2,
          categoryConfidence: "HIGH",
          reasoning: "The issue has been verified.",
        },
      }),
    );

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "App Crash",
      senderName: "Bao Ngoc",
      summary: "The app crash has been QA verified and closed.",
      categories,
      userId: "user-123",
    });

    expect(generateText).toHaveBeenCalledWith({
      prompt:
        "PROMPT Subject: App Crash, Sender: Bao Ngoc, Summary: The app crash has been QA verified and closed., Categories: 1. QA failed — Issues that failed QA\n2. QA passed — Issues that passed QA",
      systemPrompt: "SYSTEM_PROMPT",
      temperature: 0.3,
      maxTokens: 2000,
      jsonMode: true,
      userId: "user-123",
    });

    expect(result).toEqual({
      categoryNumber: 2,
      categoryName: "QA passed",
      categoryConfidence: "HIGH",
      reasoning: "The issue has been verified.",
    });
  });

  describe("GitHub ruleset gating", () => {
    const VALID_RESPONSE = JSON.stringify({
      result: { categoryNumber: 1, categoryConfidence: "HIGH" },
    });

    async function renderedSystemPrompt(
      overrides: Partial<Parameters<typeof categoriseFromSummary>[2]>,
    ): Promise<string> {
      jest.mocked(getPrompt).mockReturnValueOnce({
        prompt: "PROMPT",
        systemPrompt: "GITHUB_RULES={{showGithubRules}}",
      } as ReturnType<typeof getPrompt>);
      generateText.mockResolvedValue(VALID_RESPONSE);
      await categoriseFromSummary(generateText, logger, {
        subject: "Subject",
        summary: "A summary",
        categories,
        ...overrides,
      });
      return generateText.mock.calls[0][0].systemPrompt;
    }

    it("sends the GitHub rules for a GitHub sender", async () => {
      expect(
        await renderedSystemPrompt({ senderEmail: "notifications@github.com" }),
      ).toBe("GITHUB_RULES=true");
    });

    it("sends the GitHub rules when GitHub facts are attached", async () => {
      expect(
        await renderedSystemPrompt({
          senderEmail: "someone@example.com",
          githubFacts: "Item: issue #1 · state: open",
        }),
      ).toBe("GITHUB_RULES=true");
    });

    it("omits the GitHub rules for non-GitHub mail", async () => {
      expect(
        await renderedSystemPrompt({ senderEmail: "billing@xero.com" }),
      ).toBe("GITHUB_RULES=false");
    });
  });

  it("handles markdown codeblock wrapping in LLM response", async () => {
    generateText.mockResolvedValue(
      `\`\`\`json\n${JSON.stringify({
        categoryNumber: 1,
        categoryConfidence: "medium",
        reasoning: "QA failed reported.",
      })}\n\`\`\``,
    );

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "App Crash",
      summary: "QA failure was reported.",
      categories,
    });

    expect(result).toEqual({
      categoryNumber: 1,
      categoryName: "QA failed",
      categoryConfidence: "MEDIUM",
      reasoning: "QA failed reported.",
    });
  });

  it("resolves to Other when categoryNumber is 0", async () => {
    generateText.mockResolvedValue(
      JSON.stringify({
        categoryNumber: 0,
        categoryConfidence: "LOW",
        reasoning: "Unrelated to QA.",
      }),
    );

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "Lunch",
      summary: "Team lunch invitation.",
      categories,
    });

    expect(result).toEqual({
      categoryNumber: 0,
      categoryName: "Other",
      categoryConfidence: "LOW",
      reasoning: "Unrelated to QA.",
    });
  });

  it("returns null and logs warning if response does not contain a JSON object", async () => {
    generateText.mockResolvedValue("This is not JSON");

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "Test",
      summary: "This is a summary",
      categories,
    });

    expect(result).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("No JSON object in response"),
    );
  });

  it("returns null and logs error if generateText throws an exception", async () => {
    generateText.mockRejectedValue(new Error("LLM failure"));

    const result = await categoriseFromSummary(generateText, logger, {
      subject: "Test",
      summary: "This is a summary",
      categories,
    });

    expect(result).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("LLM failure"),
    );
  });

  describe("categoryName reconciliation (Nova Lite mis-count)", () => {
    it("trusts an exact categoryName over a WRONG categoryNumber", async () => {
      // The model named "QA passed" in its reasoning but mis-counted the
      // position, emitting categoryNumber 1 ("QA failed"). The exact name
      // match must win so the thread lands in the category it reasoned about.
      generateText.mockResolvedValue(
        JSON.stringify({
          result: {
            categoryNumber: 1,
            categoryName: "QA passed",
            categoryConfidence: "HIGH",
            reasoning: "The fix was verified.",
          },
        }),
      );

      const result = await categoriseFromSummary(generateText, logger, {
        subject: "App Crash",
        summary: "The app crash has been QA verified and closed.",
        categories,
      });

      expect(result?.categoryName).toBe("QA passed");
    });

    it("matches categoryName case/emoji-insensitively", async () => {
      generateText.mockResolvedValue(
        JSON.stringify({
          result: {
            categoryNumber: 1,
            categoryName: "qa passed",
            categoryConfidence: "HIGH",
            reasoning: "Verified.",
          },
        }),
      );

      const result = await categoriseFromSummary(generateText, logger, {
        subject: "App Crash",
        summary: "Verified.",
        categories,
      });

      expect(result?.categoryName).toBe("QA passed");
    });

    it("falls back to categoryNumber when categoryName is a fabricated near-name", async () => {
      generateText.mockResolvedValue(
        JSON.stringify({
          result: {
            categoryNumber: 2,
            categoryName: "QA passed successfully",
            categoryConfidence: "MEDIUM",
            reasoning: "Verified.",
          },
        }),
      );

      const result = await categoriseFromSummary(generateText, logger, {
        subject: "App Crash",
        summary: "Verified.",
        categories,
      });

      expect(result?.categoryName).toBe("QA passed");
    });

    it("resolves to Other when categoryName is fabricated and there is no usable number", async () => {
      generateText.mockResolvedValue(
        JSON.stringify({
          result: {
            categoryName: "QA passed successfully",
            categoryConfidence: "LOW",
            reasoning: "Unclear.",
          },
        }),
      );

      const result = await categoriseFromSummary(generateText, logger, {
        subject: "App Crash",
        summary: "Unclear.",
        categories,
      });

      expect(result?.categoryName).toBe("Other");
      expect(result?.categoryNumber).toBeNull();
    });
  });
});

describe("categoriseFromSummary — protoCategorySuggestion", () => {
  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as jest.Mocked<Logger>;
  const categories = [{ name: "Sales", description: "Sales discussions" }];

  it("returns the proto suggestion when the pick is Other", async () => {
    const generateText = jest.fn().mockResolvedValue(
      JSON.stringify({
        result: {
          categoryNumber: 0,
          categoryName: "Other",
          categoryConfidence: "LOW",
          reasoning: "No listed category fits an automated alert.",
          protoCategorySuggestion: {
            name: "🖥️ Infrastructure Alerts",
            description: "Automated monitoring alerts",
            reasoning:
              "'Sales' was the closest but this is an automated alert.",
          },
        },
      }),
    );
    const result = await categoriseFromSummary(generateText, logger, {
      subject: "[ALERT] api-prod",
      summary: "HTTP 5xx rate exceeded threshold.",
      categories,
    });
    expect(result?.categoryName).toBe("Other");
    expect(result?.protoCategorySuggestion).toEqual({
      name: "🖥️ Infrastructure Alerts",
      description: "Automated monitoring alerts",
      reasoning: "'Sales' was the closest but this is an automated alert.",
    });
  });

  it("drops a proto suggestion when a listed category was chosen", async () => {
    const generateText = jest.fn().mockResolvedValue(
      JSON.stringify({
        result: {
          categoryNumber: 1,
          categoryName: "Sales",
          categoryConfidence: "HIGH",
          reasoning: 'matches "Sales"',
          protoCategorySuggestion: { name: "🧾 Receipts", description: "x" },
        },
      }),
    );
    const result = await categoriseFromSummary(generateText, logger, {
      subject: "Pricing",
      summary: "Asks for a quote.",
      categories,
    });
    expect(result?.categoryName).toBe("Sales");
    expect(result?.protoCategorySuggestion).toBeUndefined();
  });
});

describe("categoriseWithEscalation", () => {
  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as jest.Mocked<Logger>;
  const categories = [
    { name: "QA failed", description: "Issues that failed QA" },
    { name: "QA passed", description: "Issues that passed QA" },
  ];
  const params = {
    subject: "App Crash",
    senderName: "Bao Ngoc",
    summary: "The app crash has been QA verified and closed.",
    categories,
    userId: "user-123",
  };
  const response = (categoryNumber: number, categoryConfidence: string) =>
    JSON.stringify({
      result: {
        categoryNumber,
        categoryName: categoryNumber === 0 ? "Other" : "QA passed",
        categoryConfidence,
        reasoning: "because",
      },
    });

  const escalationModel = "gemini-strong-test";

  describe("Jev shadow agreement", () => {
    const declinedJev = (categoryName: string) =>
      jest.fn((_params, onDeclined) => {
        onDeclined?.({
          categoryName,
          confidence: 0.84,
          family: { family: "GitHub / Issues", confidence: 0.97 },
        });
        return Promise.resolve(null);
      });

    it("logs agreement when Gemini picks what Jev was not trusted with", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      await categoriseWithEscalation(
        { generateText, categoriseWithJev: declinedJev("QA passed") },
        logger,
        params,
      );
      expect(logger.log).toHaveBeenCalledWith(
        '[JEV-SHADOW] decision=categorise_summary confidence=0.84 agreed=true family_agreed=true family_confidence=0.97 family="GitHub / Issues" outcome=below_threshold',
      );
    });

    it("logs a category disagreement within the same family", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      await categoriseWithEscalation(
        { generateText, categoriseWithJev: declinedJev("QA failed") },
        logger,
        params,
      );
      expect(logger.log).toHaveBeenCalledWith(
        '[JEV-SHADOW] decision=categorise_summary confidence=0.84 agreed=false family_agreed=true family_confidence=0.97 family="GitHub / Issues" outcome=below_threshold',
      );
    });

    it("logs nothing when Jev was trusted", async () => {
      (logger.log as jest.Mock).mockClear();
      const categoriseWithJev = jest.fn().mockResolvedValue({
        categoryNumber: 2,
        categoryName: "QA passed",
        categoryConfidence: "HIGH",
        reasoning: null,
      });
      await categoriseWithEscalation(
        { generateText: jest.fn(), categoriseWithJev },
        logger,
        params,
      );
      expect(logger.log).not.toHaveBeenCalledWith(
        expect.stringContaining("[JEV-SHADOW]"),
      );
    });
  });

  describe("Jev accepted-answer audit", () => {
    const SAMPLED = () => 0;
    const NOT_SAMPLED = () => 0.99;
    const jevResult: CategoriseFromSummaryResult = {
      categoryNumber: 1,
      categoryName: "QA failed",
      categoryConfidence: "HIGH",
      reasoning: 'Jev selected "QA failed" (choice confidence 93%).',
    };
    const acceptedJev = jest.fn(
      (
        _params: CategoriseFromSummaryParams,
        _onDeclined?: unknown,
        onAccepted?: (pick: JevAcceptedPick) => void,
      ) => {
        onAccepted?.({
          categoryName: "QA failed",
          confidence: 0.93,
          family: { family: "GitHub / Issues", confidence: 0.97 },
        });
        return Promise.resolve(jevResult);
      },
    );
    const flushBackgroundWork = () =>
      new Promise((resolve) => setImmediate(resolve));
    const auditLine =
      '[JEV-SHADOW] decision=categorise_summary confidence=0.93 agreed=false family_agreed=true family_confidence=0.97 family="GitHub / Issues" outcome=accepted';

    beforeEach(() => {
      (logger.log as jest.Mock).mockClear();
      delete process.env[JEV_ACCEPTED_AUDIT.SAMPLE_RATE_ENV];
    });
    afterAll(() => {
      delete process.env[JEV_ACCEPTED_AUDIT.SAMPLE_RATE_ENV];
    });

    it("re-runs the fallback for a sampled answer and logs agreement as accepted", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev: acceptedJev },
        logger,
        params,
        { random: SAMPLED },
      );
      await flushBackgroundWork();

      expect(result).toEqual({
        ...jevResult,
        decisionProvider: JEV_DECISION_PROVIDER,
      });
      expect(generateText).toHaveBeenCalledTimes(1);
      expect(generateText.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          operation: LLM_OP_CATEGORISE_SUMMARY_JEV_AUDIT,
        }),
      );
      expect(logger.log).toHaveBeenCalledWith(auditLine);
    });

    it("returns Jev's answer without waiting for the audit", async () => {
      const generateText = jest.fn(() => new Promise<string>(() => undefined));
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev: acceptedJev },
        logger,
        params,
        { random: SAMPLED },
      );
      expect(result?.categoryName).toBe("QA failed");
      expect(generateText).toHaveBeenCalledTimes(1);
    });

    it("makes no fallback call for an answer outside the sample", async () => {
      const generateText = jest.fn();
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev: acceptedJev },
        logger,
        params,
        { random: NOT_SAMPLED },
      );
      await flushBackgroundWork();

      expect(result?.categoryName).toBe("QA failed");
      expect(generateText).not.toHaveBeenCalled();
      expect(logger.log).not.toHaveBeenCalledWith(
        expect.stringContaining("[JEV-SHADOW]"),
      );
    });

    it("keeps Jev's answer and logs no agreement when the audit fails", async () => {
      const generateText = jest
        .fn()
        .mockRejectedValue(new Error("provider down"));
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev: acceptedJev },
        logger,
        params,
        { random: SAMPLED },
      );
      await flushBackgroundWork();

      expect(result).toEqual({
        ...jevResult,
        decisionProvider: JEV_DECISION_PROVIDER,
      });
      expect(logger.log).not.toHaveBeenCalledWith(
        expect.stringContaining("[JEV-SHADOW]"),
      );
    });

    it("can be turned off with the env override", async () => {
      process.env[JEV_ACCEPTED_AUDIT.SAMPLE_RATE_ENV] = "0";
      const generateText = jest.fn();
      await categoriseWithEscalation(
        { generateText, categoriseWithJev: acceptedJev },
        logger,
        params,
        { random: SAMPLED },
      );
      await flushBackgroundWork();
      expect(generateText).not.toHaveBeenCalled();
    });
  });

  describe("two-stage Jev: Gemini within Jev's family", () => {
    const familyParams = {
      ...params,
      categories: [
        { name: "Newsletters", description: "Digests" },
        ...categories,
      ],
    };
    const declinedInFamily = jest.fn((_params, onDeclined) => {
      onDeclined?.({
        categoryName: "QA failed",
        confidence: 0.6,
        family: { family: "GitHub / Issues", confidence: 0.95 },
        decision: "categorise_summary_two_stage",
        narrowToCategoryNames: ["QA failed", "QA passed"],
      });
      return Promise.resolve(null);
    });

    it("asks Gemini about the family's categories only and numbers the pick against the full list", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev: declinedInFamily },
        logger,
        { ...familyParams, escalationModel },
      );
      expect(generateText).toHaveBeenCalledTimes(1);
      const narrowedPrompt = generateText.mock.calls[0][0].prompt;
      expect(narrowedPrompt).not.toContain("Newsletters");
      expect(narrowedPrompt).toContain("QA passed");
      expect(generateText.mock.calls[0][0].model).toBeUndefined();
      expect(result).toEqual(
        expect.objectContaining({
          categoryName: "QA passed",
          categoryNumber: 3,
        }),
      );
      expect(logger.log).toHaveBeenCalledWith(
        '[JEV-SHADOW] decision=categorise_summary_two_stage confidence=0.60 agreed=false family_agreed=true family_confidence=0.95 family="GitHub / Issues" outcome=below_threshold',
      );
    });

    it("falls back to the full list when Gemini finds no fit inside the family", async () => {
      const generateText = jest
        .fn()
        .mockResolvedValueOnce(response(0, "LOW"))
        .mockResolvedValueOnce(response(3, "HIGH"));
      await categoriseWithEscalation(
        { generateText, categoriseWithJev: declinedInFamily },
        logger,
        familyParams,
      );
      expect(generateText).toHaveBeenCalledTimes(2);
      expect(generateText.mock.calls[1][0].prompt).toContain("Newsletters");
    });

    it("logs agreed=none when Jev declined before naming a category", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      const familyOnly = jest.fn((_params, onDeclined) => {
        onDeclined?.({
          categoryName: null,
          confidence: 0.7,
          family: { family: "GitHub / Issues", confidence: 0.7 },
          decision: "categorise_summary_two_stage",
        });
        return Promise.resolve(null);
      });
      await categoriseWithEscalation(
        { generateText, categoriseWithJev: familyOnly },
        logger,
        params,
      );
      expect(generateText).toHaveBeenCalledTimes(1);
      expect(logger.log).toHaveBeenCalledWith(
        '[JEV-SHADOW] decision=categorise_summary_two_stage confidence=0.70 agreed=none family_agreed=true family_confidence=0.70 family="GitHub / Issues" outcome=below_threshold',
      );
    });
  });

  it("returns the flash-lite verdict without escalating when it is confident and not Other", async () => {
    const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
    const result = await categoriseWithEscalation({ generateText }, logger, {
      ...params,
      escalationModel,
    });
    expect(result?.categoryName).toBe("QA passed");
    expect(generateText).toHaveBeenCalledTimes(1);
    expect(generateText.mock.calls[0][1]).toBe(LLMProvider.GEMINI);
    expect(generateText.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        operation: "categorise_summary",
        model: undefined,
      }),
    );
  });

  it("escalates to the strong Gemini model on a LOW or Other verdict and returns the escalated pick", async () => {
    const generateText = jest
      .fn()
      .mockResolvedValueOnce(response(0, "LOW"))
      .mockResolvedValueOnce(response(2, "HIGH"));
    const result = await categoriseWithEscalation({ generateText }, logger, {
      ...params,
      escalationModel,
    });
    expect(result?.categoryName).toBe("QA passed");
    expect(generateText).toHaveBeenCalledTimes(2);
    expect(generateText.mock.calls[0][1]).toBe(LLMProvider.GEMINI);
    expect(generateText.mock.calls[1][1]).toBe(LLMProvider.GEMINI);
    expect(generateText.mock.calls[1][0]).toEqual(
      expect.objectContaining({ model: escalationModel }),
    );
  });

  it("accepts a LOW or Other verdict as-is when no escalation model is configured", async () => {
    const generateText = jest.fn().mockResolvedValue(response(0, "LOW"));
    const result = await categoriseWithEscalation(
      { generateText },
      logger,
      params,
    );
    expect(result?.categoryName).toBe("Other");
    expect(generateText).toHaveBeenCalledTimes(1);
  });

  it("escalates when flash-lite fails outright and returns null when the strong model also fails", async () => {
    const generateText = jest
      .fn()
      .mockResolvedValueOnce("not json")
      .mockResolvedValueOnce("still not json");
    const result = await categoriseWithEscalation({ generateText }, logger, {
      ...params,
      escalationModel,
    });
    expect(result).toBeNull();
    expect(generateText).toHaveBeenCalledTimes(2);
  });

  describe("decisionProvider", () => {
    it("records the LLM that actually answered the category call", async () => {
      const generateText = jest.fn((request: LLMRequest): Promise<string> => {
        // Gemini was requested but the core service fell back to OpenAI.
        request.onProviderResolved?.(LLMProvider.OPENAI);
        return Promise.resolve(response(2, "HIGH"));
      });
      const result = await categoriseWithEscalation(
        { generateText },
        logger,
        params,
      );
      expect(result?.decisionProvider).toBe(LLMProvider.OPENAI);
    });

    it("records Jev when Jev made the pick, without calling the LLM", async () => {
      const generateText = jest.fn();
      const categoriseWithJev = jest.fn().mockResolvedValue({
        categoryNumber: 2,
        categoryName: "QA passed",
        categoryConfidence: "HIGH",
        reasoning: null,
      });
      const result = await categoriseWithEscalation(
        { generateText, categoriseWithJev },
        logger,
        params,
      );
      expect(result?.decisionProvider).toBe(JEV_DECISION_PROVIDER);
      expect(generateText).not.toHaveBeenCalled();
    });

    it("is null when the LLM path does not report a provider", async () => {
      const generateText = jest.fn().mockResolvedValue(response(2, "HIGH"));
      const result = await categoriseWithEscalation(
        { generateText },
        logger,
        params,
      );
      expect(result?.decisionProvider).toBeNull();
    });
  });
});
