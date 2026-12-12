import { ErrorTrackingService } from "../error-tracking/error-tracking.service";
import { ModelCost, TokenUsageService } from "../llm/token-usage.service";
import {
  AiCostSnapshotService,
  captureAiCostSnapshot,
} from "./ai-cost-snapshot.service";

const DAY_START = new Date("2026-10-24T00:00:00Z");

const PRICED_MODEL: ModelCost = {
  provider: "bedrock",
  model: "apac.amazon.nova-micro-v1:0",
  callCount: 90,
  promptTokens: 40_000,
  completionTokens: 5_000,
  estimatedCostUsd: 0.00222,
};
const UNPRICED_MODEL: ModelCost = {
  provider: "gemini",
  model: "gemini-99-ultra",
  callCount: 3,
  promptTokens: 1_000,
  completionTokens: 200,
  estimatedCostUsd: null,
};

function buildService(modelCosts: ModelCost[]) {
  const getUsageSummary = jest.fn().mockResolvedValue({
    totalCalls: 120,
    totalTokens: 50_000,
    totalEstimatedCostUsd: 1.23456,
    unpricedCallCount: 3,
  });
  const getCostByModel = jest.fn().mockResolvedValue(modelCosts);
  const service = new AiCostSnapshotService({
    getUsageSummary,
    getCostByModel,
  } as unknown as TokenUsageService);
  return { service, getUsageSummary, getCostByModel };
}

describe("AiCostSnapshotService", () => {
  it("queries AI usage for exactly the one UTC day", async () => {
    const { service, getUsageSummary, getCostByModel } = buildService([]);
    await service.buildSnapshot(DAY_START);
    const expectedRange = {
      startDate: DAY_START,
      endDate: new Date("2026-10-24T23:59:59.999Z"),
    };
    expect(getUsageSummary).toHaveBeenCalledWith(expectedRange);
    expect(getCostByModel).toHaveBeenCalledWith(expectedRange);
  });

  it("reports the day's estimated AI cost, usage and unpriced models", async () => {
    const { service } = buildService([PRICED_MODEL, UNPRICED_MODEL]);
    const { daily } = await service.buildSnapshot(DAY_START);
    expect(daily).toEqual({
      cost_date: "2026-10-24",
      ai_cost_usd: 1.2346,
      ai_unpriced_call_count: 3,
      ai_unpriced_models: ["gemini/gemini-99-ultra"],
      priced: false,
      ai_call_count: 120,
      ai_total_tokens: 50_000,
    });
  });

  it("marks the day priced when every model has a price", async () => {
    const { service } = buildService([PRICED_MODEL]);
    const { daily } = await service.buildSnapshot(DAY_START);
    expect(daily.priced).toBe(true);
    expect(daily.ai_unpriced_models).toEqual([]);
  });

  it("names every model, with priced=false and no cost for an unknown one", async () => {
    const { service } = buildService([PRICED_MODEL, UNPRICED_MODEL]);
    const { perModel } = await service.buildSnapshot(DAY_START);
    expect(perModel).toEqual([
      {
        cost_date: "2026-10-24",
        provider: "bedrock",
        model: "apac.amazon.nova-micro-v1:0",
        priced: true,
        ai_cost_usd: 0.0022,
        ai_call_count: 90,
        ai_prompt_tokens: 40_000,
        ai_completion_tokens: 5_000,
      },
      {
        cost_date: "2026-10-24",
        provider: "gemini",
        model: "gemini-99-ultra",
        priced: false,
        ai_cost_usd: null,
        ai_call_count: 3,
        ai_prompt_tokens: 1_000,
        ai_completion_tokens: 200,
      },
    ]);
  });
});

describe("captureAiCostSnapshot", () => {
  it("sends the daily total and one event per model, with any backfill timestamp", () => {
    const captureSystemEvent = jest.fn();
    const timestamp = new Date("2026-10-25T06:00:00Z");
    captureAiCostSnapshot(
      { captureSystemEvent } as unknown as ErrorTrackingService,
      { daily: { ai_cost_usd: 1 }, perModel: [{ model: "a" }, { model: "b" }] },
      timestamp,
    );
    expect(captureSystemEvent.mock.calls).toEqual([
      ["ai_cost_snapshot", "system:ai_costs", { ai_cost_usd: 1 }, timestamp],
      ["ai_model_cost_snapshot", "system:ai_costs", { model: "a" }, timestamp],
      ["ai_model_cost_snapshot", "system:ai_costs", { model: "b" }, timestamp],
    ]);
  });
});
