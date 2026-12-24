import { JEV, JEV_TWO_STAGE } from "../constants/jev.constants";
import { JevCategoryClient } from "./jev-category-client";
import { LLM_OP_CATEGORISE_SUMMARY } from "./llm-operations";

const PARAMS = {
  subject: "QA done",
  summary: "The fix passed QA",
  userId: "test-user",
  categories: [{ name: "QA passed", description: "Verified fixes" }],
};
const API_KEY = "test-only";
const CONFIDENCE_LOG_DECIMALS = 2;
const LOGGED_THRESHOLD = JEV.MIN_ACCEPTED_CONFIDENCE.toFixed(
  CONFIDENCE_LOG_DECIMALS,
);
const response = (choice = "1", confidence = 1) => ({
  model: JEV.DEFAULT_MODEL,
  answers: {
    category: {
      type: "choice",
      choice,
      confidence,
      probabilities: { "0": 0, "1": 1 },
    },
  },
  usage: { input_tokens: 100, output_tokens: 10 },
});

describe("JevCategoryClient", () => {
  const usage = { logUsage: jest.fn().mockResolvedValue(undefined) };
  const logger = { warn: jest.fn(), log: jest.fn() };
  const client = new JevCategoryClient(() => undefined, logger, usage);
  const CREDENTIALS = { apiKey: API_KEY };
  let fetchMock: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.spyOn(global, "fetch");
  });
  afterEach(() => jest.restoreAllMocks());

  it("uses exact category identity, an honest explanation and actual usage", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(response())));
    expect(await client.categorise(PARAMS, CREDENTIALS)).toEqual({
      categoryNumber: 1,
      categoryName: "QA passed",
      categoryConfidence: "HIGH",
      reasoning: 'Jev selected "QA passed" (choice confidence 100%).',
    });
    expect(usage.logUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: JEV.PROVIDER,
        operation: LLM_OP_CATEGORISE_SUMMARY,
        model: JEV.DEFAULT_MODEL,
        totalTokens: 110,
        userId: PARAMS.userId,
      }),
    );
    // Content-free: decision, confidence and shape only, never names or email text.
    expect(logger.log).toHaveBeenCalledWith(
      `[JEV-CONFIDENCE] decision=categorise_summary outcome=accepted confidence=1.00 threshold=${LOGGED_THRESHOLD} options=2 chose_none=false margin=1.00 family_confidence=1.00`,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      JEV.API_URL,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("accepts a confident Other verdict without fabricating a new category", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(response(JEV.OTHER_OPTION))),
    );
    const result = await client.categorise(PARAMS, CREDENTIALS);
    expect(result?.categoryName).toBe(JEV.OTHER_CATEGORY);
    expect(result?.protoCategorySuggestion).toBeUndefined();
  });

  it.each([JEV.MIN_ACCEPTED_CONFIDENCE - 0.01, 0])(
    "falls back below confidence threshold (%s)",
    async (confidence) => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify(response("1", confidence))),
      );
      expect(await client.categorise(PARAMS, CREDENTIALS)).toBeNull();
      expect(usage.logUsage).toHaveBeenCalledTimes(1);
      expect(logger.log).toHaveBeenCalledWith(
        expect.stringContaining(
          `outcome=below_threshold confidence=${confidence.toFixed(2)} threshold=${LOGGED_THRESHOLD}`,
        ),
      );
    },
  );

  it("reports a below-threshold pick so agreement with the fallback can be measured", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(response("1", 0.84))),
    );
    const onDeclined = jest.fn();
    expect(await client.categorise(PARAMS, CREDENTIALS, onDeclined)).toBeNull();
    expect(onDeclined).toHaveBeenCalledWith({
      categoryName: "QA passed",
      confidence: 0.84,
      family: { family: "GitHub / Issues", confidence: 1 },
    });
  });

  it("reports a pick it was trusted with as accepted, not declined", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(response())));
    const onDeclined = jest.fn();
    const onAccepted = jest.fn();
    await client.categorise(PARAMS, CREDENTIALS, onDeclined, onAccepted);
    expect(onDeclined).not.toHaveBeenCalled();
    expect(onAccepted).toHaveBeenCalledWith({
      categoryName: "QA passed",
      confidence: 1,
      family: { family: "GitHub / Issues", confidence: 1 },
    });
  });

  it("does not report a below-threshold pick as accepted", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(response("1", 0.84))),
    );
    const onAccepted = jest.fn();
    await client.categorise(PARAMS, CREDENTIALS, undefined, onAccepted);
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it("accepts the threshold boundary", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(response("1", JEV.MIN_ACCEPTED_CONFIDENCE))),
    );
    expect(await client.categorise(PARAMS, CREDENTIALS)).not.toBeNull();
  });

  it.each([
    { credentials: null, enabled: undefined },
    { credentials: { apiKey: API_KEY }, enabled: "false" },
  ])(
    "does not send data when unavailable (%s)",
    async ({ credentials, enabled }) => {
      const disabled = new JevCategoryClient(
        (key) => (key === JEV.ENABLED_ENV ? enabled : undefined),
        logger,
        usage,
      );
      expect(await disabled.categorise(PARAMS, credentials)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("sends the given key and reports a refused key so Settings can show it", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 401 }));
    const onRejected = jest.fn();
    expect(
      await client.categorise(PARAMS, { apiKey: "user-jev-key", onRejected }),
    ).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      JEV.API_URL,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer user-jev-key",
        }),
      }),
    );
    expect(onRejected).toHaveBeenCalledTimes(1);
  });

  it("falls back on a timeout without logging email contents or credential", async () => {
    fetchMock.mockRejectedValue(
      new Error(`sensitive ${API_KEY} ${PARAMS.summary}`),
    );
    expect(await client.categorise(PARAMS, CREDENTIALS)).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      "Jev categorisation unavailable (request_failed); falling back to Gemini",
    );
  });

  it("logs the HTTP status when TypeSafe refuses a categorisation request", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 402 }));
    expect(await client.categorise(PARAMS, CREDENTIALS)).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      "Jev categorisation unavailable (http_402); falling back to Gemini",
    );
  });

  it("rejects unknown choices and unsupported taxonomy sizes", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(response("99"))));
    expect(await client.categorise(PARAMS, CREDENTIALS)).toBeNull();
    fetchMock.mockClear();
    expect(
      await client.categorise(
        {
          ...PARAMS,
          categories: Array.from({ length: JEV.MAX_OPTIONS }, (_, i) => ({
            name: String(i),
          })),
        },
        CREDENTIALS,
      ),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("two-stage (enabled)", () => {
    const FAMILY_PARAMS = {
      ...PARAMS,
      categories: [
        { name: "Github QA failed issues", description: "QA rejected" },
        { name: "Github QA passed issues", description: "QA verified" },
        { name: "Newsletters" },
      ],
    };
    const answerTo = (questionId: string, choice: string) => ({
      model: JEV.DEFAULT_MODEL,
      answers: {
        [questionId]: {
          type: "choice",
          choice,
          confidence: 0.95,
          // Both stages here offer three options: "0" (Other), "1" and "2".
          probabilities: { "0": 0, "1": 0, "2": 0, [choice]: 0.95 },
        },
      },
      usage: { input_tokens: 50, output_tokens: 5 },
    });
    const isTwoStageEnabled = true;
    const twoStage = new JevCategoryClient(
      () => undefined,
      logger,
      usage,
      isTwoStageEnabled,
    );

    it("asks for the family, then the category, logging usage for both calls", async () => {
      fetchMock
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify(answerTo(JEV_TWO_STAGE.FAMILY_QUESTION_ID, "1")),
          ),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify(answerTo(JEV.QUESTION_ID, "2"))),
        );
      const onAccepted = jest.fn();
      const result = await twoStage.categorise(
        FAMILY_PARAMS,
        CREDENTIALS,
        undefined,
        onAccepted,
      );
      expect(onAccepted).toHaveBeenCalledWith(
        expect.objectContaining({
          categoryName: "Github QA passed issues",
          decision: JEV_TWO_STAGE.DECISION,
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          categoryNumber: 2,
          categoryName: "Github QA passed issues",
        }),
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(usage.logUsage).toHaveBeenCalledTimes(2);
    });

    it("stays single-stage when grouping would not shrink the choice", async () => {
      fetchMock.mockResolvedValue(new Response(JSON.stringify(response())));
      await twoStage.categorise(PARAMS, CREDENTIALS);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(logger.log).toHaveBeenCalledWith(
        expect.stringContaining("decision=categorise_summary outcome="),
      );
    });

    it("stays single-stage when the flag is off", async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify(answerTo(JEV.QUESTION_ID, "2"))),
      );
      await client.categorise(FAMILY_PARAMS, CREDENTIALS);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});
