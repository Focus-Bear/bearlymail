import { JEV_DECISION_KINDS } from "../../constants/jev.constants";
import { LLMProvider, type LLMRequest } from "../llm.types";
import type { JevDecisionAttempt } from "./jev-decision-client";
import { JEV_ROUTE_OUTCOMES } from "./jev-route-log";

/**
 * Decisions whose fallback goes to Gemini only because Jev being unsure marks
 * the case as hard (#623, #628). A Jev error says nothing about difficulty, so
 * those calls stay on Nova Micro: on 15-17 Dec 2026 a Jev outage sent every
 * priority decision to Gemini for 44 hours.
 */
const UNSURE_ESCALATION_KINDS: ReadonlySet<string> = new Set([
  JEV_DECISION_KINDS.PRIORITY_SCORES,
  JEV_DECISION_KINDS.INCREMENTAL_PRIORITY,
]);

/** The provider a decision's LLM fallback runs on, given how the Jev attempt went. */
export function fallbackProviderFor(
  request: Pick<LLMRequest, "jevDecision">,
  attempt: Pick<JevDecisionAttempt, "jev">,
  requested: LLMProvider | undefined,
): LLMProvider | undefined {
  const decisionKind = request.jevDecision?.kind;
  const isJevError = attempt.jev.outcome === JEV_ROUTE_OUTCOMES.ERROR;
  const isUnsureEscalation =
    requested === LLMProvider.GEMINI &&
    !!decisionKind &&
    UNSURE_ESCALATION_KINDS.has(decisionKind);
  return isJevError && isUnsureEscalation ? LLMProvider.BEDROCK : requested;
}
