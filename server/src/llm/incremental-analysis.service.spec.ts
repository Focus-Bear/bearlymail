import { JEV_DECISION_KINDS } from "../constants/jev.constants";
import { IncrementalAnalysisService } from "./incremental-analysis.service";
import { LLMProvider } from "./llm.types";
import type { LLMCoreService } from "./llm-core.service";
import {
  LLM_OP_INCREMENTAL_PRIORITY_CHECK,
  LLM_OP_INCREMENTAL_SUMMARY,
} from "./llm-operations";

const EXISTING_STATE = {
  priorityScore: 45,
  urgencyScore: 30,
  category: "Customer Support",
  summary: "Customer asking about pricing.",
};
const NEW_EMAIL = {
  from: "customer@example.com",
  subject: "Re: Pricing",
  body: "Thanks, that answers my question.",
  receivedAt: new Date("2026-12-12T00:00:00Z"),
};
const NO_RECALC = {
  needsFullRecalc: false,
  reason: "Acknowledgement",
  suggestedUrgencyDelta: -5,
  categoryMightChange: false,
};

describe("IncrementalAnalysisService", () => {
  let generateText: jest.Mock;
  let service: IncrementalAnalysisService;

  beforeEach(() => {
    generateText = jest.fn();
    service = new IncrementalAnalysisService({
      generateText,
    } as unknown as LLMCoreService);
  });

  describe("checkIfRecalcNeeded", () => {
    it("asks Jev first and sends its unsure cases to Gemini, not Nova", async () => {
      generateText.mockResolvedValue(JSON.stringify({ result: NO_RECALC }));

      const result = await service.checkIfRecalcNeeded(
        EXISTING_STATE,
        NEW_EMAIL,
        undefined,
        undefined,
        "user-1",
      );

      expect(result).toEqual(NO_RECALC);
      expect(generateText).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: LLM_OP_INCREMENTAL_PRIORITY_CHECK,
          jevDecision: {
            kind: JEV_DECISION_KINDS.INCREMENTAL_PRIORITY,
            input: {},
          },
        }),
        LLMProvider.GEMINI,
        "user-1",
      );
    });

    it("uses a provider the caller names", async () => {
      generateText.mockResolvedValue(JSON.stringify({ result: NO_RECALC }));

      await service.checkIfRecalcNeeded(
        EXISTING_STATE,
        NEW_EMAIL,
        undefined,
        LLMProvider.OPENAI,
      );

      expect(generateText).toHaveBeenCalledWith(
        expect.anything(),
        LLMProvider.OPENAI,
        undefined,
      );
    });

    it("asks for a full recalculation when the answer can't be parsed", async () => {
      generateText.mockResolvedValue("not json");

      const result = await service.checkIfRecalcNeeded(
        EXISTING_STATE,
        NEW_EMAIL,
      );

      expect(result.needsFullRecalc).toBe(true);
    });
  });

  it("keeps the incremental summary on Nova", async () => {
    generateText.mockResolvedValue(
      JSON.stringify({
        result: { updatedSummary: "Updated", significantChange: false },
      }),
    );

    await service.updateSummaryIncrementally({
      existingSummary: "Old",
      newEmail: NEW_EMAIL,
    });

    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({ operation: LLM_OP_INCREMENTAL_SUMMARY }),
      LLMProvider.BEDROCK,
      undefined,
    );
  });
});
