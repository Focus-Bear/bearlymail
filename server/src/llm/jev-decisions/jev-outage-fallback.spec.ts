import { JEV_DECISION_KINDS } from "../../constants/jev.constants";
import { JEV_OUTCOMES } from "../jev-confidence-log";
import { LLMProvider, type LLMRequest } from "../llm.types";
import type { JevDecisionRequest } from "./jev-decision.types";
import { fallbackProviderFor } from "./jev-outage-fallback";
import { JEV_ROUTE_OUTCOMES, type JevRouteOutcome } from "./jev-route-log";

const resolve = (
  kind: JevDecisionRequest["kind"],
  outcome: JevRouteOutcome,
  requested: LLMProvider,
) =>
  fallbackProviderFor(
    { jevDecision: { kind, input: {} } as LLMRequest["jevDecision"] },
    { jev: { outcome, latencyMs: null, costUsd: null } },
    requested,
  );

describe("fallbackProviderFor", () => {
  it.each([
    JEV_DECISION_KINDS.PRIORITY_SCORES,
    JEV_DECISION_KINDS.INCREMENTAL_PRIORITY,
  ])("keeps %s on Nova when Jev errored", (kind) => {
    expect(resolve(kind, JEV_ROUTE_OUTCOMES.ERROR, LLMProvider.GEMINI)).toBe(
      LLMProvider.BEDROCK,
    );
  });

  it("escalates to Gemini when Jev was unsure", () => {
    expect(
      resolve(
        JEV_DECISION_KINDS.PRIORITY_SCORES,
        JEV_OUTCOMES.BELOW_THRESHOLD,
        LLMProvider.GEMINI,
      ),
    ).toBe(LLMProvider.GEMINI);
  });

  it("leaves decisions that chose Gemini for other reasons alone", () => {
    expect(
      resolve(
        JEV_DECISION_KINDS.CATEGORY_DUPLICATE,
        JEV_ROUTE_OUTCOMES.ERROR,
        LLMProvider.GEMINI,
      ),
    ).toBe(LLMProvider.GEMINI);
  });

  it("keeps a deployment's own provider, such as claude-cli", () => {
    expect(
      resolve(
        JEV_DECISION_KINDS.PRIORITY_SCORES,
        JEV_ROUTE_OUTCOMES.ERROR,
        LLMProvider.CLAUDE_CLI,
      ),
    ).toBe(LLMProvider.CLAUDE_CLI);
  });
});
