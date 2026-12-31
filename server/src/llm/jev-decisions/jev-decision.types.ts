import type { JEV_DECISION_KINDS } from "../../constants/jev.constants";
import type { JevAnswer, JevQuestion } from "../jev-system-one";

export interface JevDecisionOutcome {
  /** Value serialised into the exact JSON contract the caller already parses. */
  output: unknown;
  /** True when the contract needs generated text or extraction Jev cannot give. */
  generationRequired: boolean;
  /** Answers that shaped `output`; only these are confidence-gated. */
  usedKeys: string[];
}

/**
 * Accepts the listed Score answers on their spread in points instead of
 * `minConfidence`. Jev's score is an expected level, so a 50/50 split between
 * two neighbouring levels is a precise answer that the most-probable-level
 * confidence reads as weak.
 */
export interface JevScoreSpreadGate {
  /** Point value of each gated Score question's levels, in level order. */
  levels: Readonly<Record<string, readonly number[]>>;
  /** Largest standard deviation, in points, accepted without fallback. */
  maxSpreadPoints: number;
}

export interface JevDecisionDefinition<Input> {
  /** Lowest per-answer confidence (Jev's documented scale) accepted without fallback. */
  minConfidence: number;
  /** Score answers judged on spread rather than `minConfidence`. */
  scoreSpreadGate?: JevScoreSpreadGate;
  /**
   * Lower confidence bar for a yes/no answer that says "no", by question key,
   * where a wrong "no" costs much less than a wrong "yes". A "yes" still needs
   * `minConfidence`.
   */
  noAnswerMinConfidence?: Readonly<Record<string, number>>;
  questions(input: Input): Record<string, JevQuestion>;
  compose(input: Input, answers: Record<string, JevAnswer>): JevDecisionOutcome;
  /** Opt-in calibration logging; never changes what is accepted. */
  shadow?: JevDecisionShadow;
}

/** Content-free comparison values (numbers and flags only), in log order. */
export type JevShadowFields = Record<string, number | boolean>;

export interface JevShadowComparison {
  /** Accepting Jev would have given a materially equal outcome. */
  agreed: boolean;
  /** Raw values on both sides plus per-field agreement, so tolerances can be re-chosen. */
  fields: JevShadowFields;
}

/** A decision's contract body: the `result` object, or the whole JSON when there is none. */
export type JevContractResult = Record<string, unknown>;

/**
 * How a decision is calibrated against its LLM fallback: per-answer metrics
 * for every Jev answer, and a comparison when Jev was below threshold.
 */
export interface JevDecisionShadow {
  /** Point value of each Score question's levels, in level order, so spreads read in points. */
  scoreLevels: Readonly<Record<string, readonly number[]>>;
  /** Null when the fallback result lacks the compared fields. */
  compare(
    jevResult: JevContractResult,
    fallbackResult: JevContractResult,
  ): JevShadowComparison | null;
}

type NoInput = Record<string, never>;

export interface McpToolCandidate {
  name: string;
  description?: string;
  inputSchema?: { properties?: Record<string, { type?: unknown }> };
}

export interface JevDecisionInputs {
  [JEV_DECISION_KINDS.WORKFLOW_CONDITION]: NoInput;
  [JEV_DECISION_KINDS.DISTRACTION_PHRASE]: NoInput;
  [JEV_DECISION_KINDS.MCP_SENDER_TOOL]: { tools: McpToolCandidate[] };
  [JEV_DECISION_KINDS.MERGE_DUPLICATE_CATEGORIES]: {
    categories: { name: string; description: string }[];
  };
  /** Candidate names in the order the prompt numbers them (1-based). */
  [JEV_DECISION_KINDS.CATEGORY_DUPLICATE]: { candidateNames: string[] };
  [JEV_DECISION_KINDS.INCREMENTAL_PRIORITY]: NoInput;
  [JEV_DECISION_KINDS.CONTACT_TYPE]: NoInput;
  [JEV_DECISION_KINDS.EMAIL_TYPE]: NoInput;
  [JEV_DECISION_KINDS.CUSTOM_EXCLUSION_RULES]: { rules: string[] };
  [JEV_DECISION_KINDS.PHISHING_CLEARANCE]: NoInput;
  [JEV_DECISION_KINDS.PRIORITY_SCORES]: {
    /** The category already assigned upstream, echoed back as category 1. */
    assignedCategoryName: string;
    /** False when the user has no goals or current work to align with. */
    hasGoals: boolean;
  };
  [JEV_DECISION_KINDS.MEETING_PROPOSAL_GATE]: NoInput;
  [JEV_DECISION_KINDS.RULE_SANITY_ACCEPT]: NoInput;
  /** The batch's email keys, in the order the prompt lists them. */
  [JEV_DECISION_KINDS.BATCH_PRIORITY_TRIAGE]: { emailKeys: string[] };
}

export type JevDecisionKind = keyof JevDecisionInputs;

/** Attached to an LLM request so the core service can try Jev first. */
export type JevDecisionRequest = {
  [Kind in JevDecisionKind]: { kind: Kind; input: JevDecisionInputs[Kind] };
}[JevDecisionKind];

export type JevDecisionRegistry = {
  [Kind in JevDecisionKind]: JevDecisionDefinition<JevDecisionInputs[Kind]>;
};
