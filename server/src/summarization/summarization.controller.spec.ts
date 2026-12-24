import { SummarizationController } from "./summarization.controller";
import { SummarizationService } from "./summarization.service";

const SUMMARY_RESULT = {
  summary: "Your sending is paused.",
  threadId: "pt1",
  emailThreadId: "t1",
  summaryDebug: {},
};

function controllerReturning(result: Record<string, unknown>) {
  const summarizationService = {
    summarizeEmailWithPhishing: jest.fn().mockResolvedValue({
      ...SUMMARY_RESULT,
      ...result,
    }),
    persistSummaryForThread: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new SummarizationController(
    summarizationService as unknown as SummarizationService,
  );
  return { controller, summarizationService };
}

const request = { user: { userId: "user-1" } };
const tldrRule = { type: "tldr" } as Parameters<
  SummarizationController["summarizeEmail"]
>[2];

describe("SummarizationController.summarizeEmail", () => {
  it("stores and returns the verdict when the analysis gave one", async () => {
    const verdict = { confidence: "high", reason: "Claims to be SendGrid." };
    const { controller, summarizationService } = controllerReturning({
      phishingSignal: verdict,
    });

    const response = await controller.summarizeEmail(request, "e1", tldrRule);

    expect(response.phishingSignal).toEqual(verdict);
    expect(summarizationService.persistSummaryForThread).toHaveBeenCalledWith(
      "user-1",
      "pt1",
      "t1",
      SUMMARY_RESULT.summary,
      {
        summaryType: "tldr",
        phishingSignal: verdict,
      },
    );
  });

  it("leaves the verdict out when the analysis gave none, so it is kept", async () => {
    const { controller, summarizationService } = controllerReturning({
      phishingSignal: null,
      phishingVerdictMissing: true,
    });

    const response = await controller.summarizeEmail(request, "e1", tldrRule);

    expect(response).not.toHaveProperty("phishingSignal", null);
    expect(response.phishingSignal).toBeUndefined();
    expect(summarizationService.persistSummaryForThread).toHaveBeenCalledWith(
      "user-1",
      "pt1",
      "t1",
      SUMMARY_RESULT.summary,
      {
        summaryType: "tldr",
        phishingSignal: undefined,
      },
    );
  });
});
