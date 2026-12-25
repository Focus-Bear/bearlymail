import type { LoggerPort } from "../../shared/email-intelligence/ports";
import {
  formatNumber,
  JEV_OUTCOMES,
  type JevOutcome,
  type JevShadowOutcome,
} from "../jev-confidence-log";
import type { JevAnswer } from "../jev-system-one";
import {
  type JevAnswerMetrics,
  measureAnswer,
  weakestAnswerKey,
} from "./jev-answer-metrics";
import type {
  JevContractResult,
  JevDecisionShadow,
  JevShadowComparison,
} from "./jev-decision.types";

/**
 * Prefix of the one-line, content-free record written for every answer of a
 * decision that defines `shadow`, accepted or not: alternative confidence
 * measures per used answer, so acceptance rules other than "minimum documented
 * confidence" can be costed. Per answer key: `.conf` (documented confidence),
 * `.p_yes` (yes/no), `.points` / `.sd` / `.adj` (Score: interpolated points,
 * standard deviation in points, probability within one level of the top).
 * `min_key` is the answer that set `confidence`. Unused answers are absent.
 * Lines end in an ANSI colour code, so parse with a regex. Share of
 * prioritise-email answers a looser rule would accept (run once with the
 * rule's filter lines, once without, and compare counts):
 *   filter @message like "[JEV-ANSWER-METRICS]"
 *   | parse @message /decision=(?<decision>[a-z_-]+) outcome=(?<outcome>[a-z_]+) confidence=(?<confidence>[0-9.]+) threshold=(?<threshold>[0-9.]+) min_key=(?<minKey>[A-Za-z]+)/
 *   | parse @message /newsletter\.p_yes=(?<newsletterP>[0-9.]+)/
 *   | parse @message /urgencyScore\.adj=(?<urgencyAdj>[0-9.]+)/
 *   | parse @message /goalAlignmentScore\.adj=(?<goalAdj>[0-9.]+)/
 *   | filter decision = "prioritise-email-prompts"
 *   | filter newsletterP >= 0.85 or newsletterP <= 0.15
 *   | filter not ispresent(urgencyAdj) or urgencyAdj >= 0.9
 *   | filter not ispresent(goalAdj) or goalAdj >= 0.9
 *   | stats count(*) as answers by outcome
 * Which answer blocks acceptance:
 *   filter @message like "[JEV-ANSWER-METRICS]" and @message like "outcome=below_threshold"
 *   | parse @message /decision=(?<decision>[a-z_-]+) .* min_key=(?<minKey>[A-Za-z]+)/
 *   | stats count(*) as answers by decision, minKey
 */
export const JEV_ANSWER_METRICS_LOG_TAG = "[JEV-ANSWER-METRICS]";

/**
 * Prefix of the one-line, content-free record written when the LLM fallback
 * answered a decision Jev had also answered: Jev's composed values next to the
 * fallback's, decision-specific `agreed` flags (`agreed` = the outcome would
 * have been materially the same), the same per-answer metrics as
 * `[JEV-ANSWER-METRICS]`, then `outcome`. `outcome=below_threshold`: Jev was
 * not trusted and the fallback decided; agreement per band of any metric is
 * the accuracy estimate for accepting that band. `outcome=accepted`: Jev's
 * answer was used and a sample (JEV_ACCEPTED_AUDIT) re-ran the fallback in the
 * background; agreement is the accuracy of the answers BearlyMail applies.
 * Lines from before `outcome` existed are all below_threshold. Accuracy of
 * accepted answers:
 *   filter @message like "[JEV-DECISION-SHADOW]" and @message like "outcome=accepted"
 *   | parse @message /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) .* agreed=(?<agreed>true|false)/
 *   | stats count(*) as answers, avg(if(agreed = "true", 1, 0)) as agreement by decision
 * Agreement by ±1-level mass of urgency:
 *   filter @message like "[JEV-DECISION-SHADOW]"
 *   | parse @message /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) min_key=(?<minKey>[A-Za-z]+) fallback_provider=(?<fallbackProvider>[a-z_-]+) agreed=(?<agreed>true|false)/
 *   | parse @message /urgencyScore\.adj=(?<urgencyAdj>[0-9.]+)/
 *   | filter decision = "prioritise-email-prompts"
 *   | fields floor(urgencyAdj * 10) / 10 as band, if(agreed = "true", 1, 0) as agreedNum
 *   | stats count(*) as answers, avg(agreedNum) as agreement by band
 *   | sort band desc
 * Agreement by documented-confidence band, per decision (swap `confidence`
 * for `newsletterP`, `urgencySd`, ... to band on another measure):
 *   filter @message like "[JEV-DECISION-SHADOW]"
 *   | parse @message /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) .* agreed=(?<agreed>true|false)/
 *   | fields floor(confidence * 10) / 10 as band, if(agreed = "true", 1, 0) as agreedNum
 *   | stats count(*) as answers, avg(agreedNum) as agreement by decision, band
 *   | sort decision, band desc
 */
export const JEV_DECISION_SHADOW_LOG_TAG = "[JEV-DECISION-SHADOW]";

const NO_VALUE = "none";

export interface JevAnswerMetricsRecord {
  decision: string;
  outcome: JevOutcome;
  confidence: number | null;
  threshold: number;
  answers: JevAnswerMetrics[];
  /** Trial questions' metrics; never part of `min_key`. */
  trialAnswers: JevAnswerMetrics[];
}

export interface JevDecisionShadowRecord {
  decision: string;
  outcome: JevShadowOutcome;
  confidence: number | null;
  answers: JevAnswerMetrics[];
  trialAnswers: JevAnswerMetrics[];
  /** Engine that produced the fallback answer (Nova and Gemini agree differently). */
  fallbackProvider: string | null;
  comparison: JevShadowComparison;
}

function formatAnswer(answer: JevAnswerMetrics): string[] {
  const { key } = answer;
  const fields = [`${key}.conf=${formatNumber(answer.confidence)}`];
  if (answer.probabilityYes !== undefined)
    fields.push(`${key}.p_yes=${formatNumber(answer.probabilityYes)}`);
  if (answer.points !== undefined)
    fields.push(`${key}.points=${answer.points}`);
  if (answer.pointsSpread !== undefined)
    fields.push(`${key}.sd=${formatNumber(answer.pointsSpread)}`);
  if (answer.adjacentMass !== undefined)
    fields.push(`${key}.adj=${formatNumber(answer.adjacentMass)}`);
  return fields;
}

function formatShadowValue(value: number | boolean): string {
  if (typeof value === "boolean" || Number.isInteger(value))
    return String(value);
  return formatNumber(value);
}

function minKeyField(answers: JevAnswerMetrics[]): string {
  return `min_key=${weakestAnswerKey(answers) ?? NO_VALUE}`;
}

/** Space-separated key=value pairs; new fields only ever go on the end. */
export function formatJevAnswerMetricsRecord(
  record: JevAnswerMetricsRecord,
): string {
  return [
    JEV_ANSWER_METRICS_LOG_TAG,
    `decision=${record.decision}`,
    `outcome=${record.outcome}`,
    `confidence=${formatNumber(record.confidence)}`,
    `threshold=${formatNumber(record.threshold)}`,
    minKeyField(record.answers),
    ...record.answers.flatMap(formatAnswer),
    ...record.trialAnswers.flatMap(formatAnswer),
  ].join(" ");
}

export function formatJevDecisionShadowRecord(
  record: JevDecisionShadowRecord,
): string {
  return [
    JEV_DECISION_SHADOW_LOG_TAG,
    `decision=${record.decision}`,
    `confidence=${formatNumber(record.confidence)}`,
    minKeyField(record.answers),
    `fallback_provider=${record.fallbackProvider ?? NO_VALUE}`,
    `agreed=${record.comparison.agreed}`,
    ...Object.entries(record.comparison.fields).map(
      ([field, value]) => `${field}=${formatShadowValue(value)}`,
    ),
    ...record.answers.flatMap(formatAnswer),
    ...record.trialAnswers.flatMap(formatAnswer),
    // Last, so the documented parse patterns written before it still match.
    `outcome=${record.outcome}`,
  ].join(" ");
}

function isContractObject(value: unknown): value is JevContractResult {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** The `result` body of a decision's JSON contract (or the whole object when it has none). */
export function contractResult(value: unknown): JevContractResult | null {
  if (!isContractObject(value)) return null;
  return isContractObject(value.result) ? value.result : value;
}

const JSON_OBJECT_PATTERN = /\{[\s\S]*\}/;

/** The fallback's JSON contract body; null for anything unparseable. */
export function parseFallbackResult(text: string): JevContractResult | null {
  const json = text.match(JSON_OBJECT_PATTERN);
  if (!json) return null;
  try {
    return contractResult(JSON.parse(json[0]));
  } catch {
    return null;
  }
}

/** Runs the fallback comparison once the LLM has answered; never throws. */
export type JevFallbackComparer = (
  fallbackText: string,
  fallbackProvider: string | null,
) => void;

export const NO_FALLBACK_COMPARISON: JevFallbackComparer = () => undefined;

export interface JevShadowInput {
  decision: string;
  shadow: JevDecisionShadow;
  outcome: JevOutcome;
  confidence: number | null;
  threshold: number;
  answers: Record<string, JevAnswer>;
  usedKeys: string[];
  jevOutput: unknown;
  /** An accepted answer picked for the JEV_ACCEPTED_AUDIT sample. */
  isAuditSampled: boolean;
}

type ShadowLogger = Pick<LoggerPort, "log" | "warn">;

/** Calibration logging must never change or break a decision. */
function runSafely<Result>(
  logger: ShadowLogger,
  decision: string,
  fallbackValue: Result,
  work: () => Result,
): Result {
  try {
    return work();
  } catch {
    logger.warn(`Jev ${decision} shadow logging failed; ignoring`);
    return fallbackValue;
  }
}

function measureAnswers(
  input: JevShadowInput,
  keys: readonly string[],
): JevAnswerMetrics[] {
  return keys.map((key) =>
    measureAnswer(key, input.answers[key], input.shadow.scoreLevels[key]),
  );
}

function measureUsedAnswers(input: JevShadowInput): JevAnswerMetrics[] {
  return measureAnswers(input, input.usedKeys);
}

/** Trial questions are only asked for some inputs (e.g. users with goals). */
function measureTrialAnswers(input: JevShadowInput): JevAnswerMetrics[] {
  const askedKeys = (input.shadow.trialKeys ?? []).filter(
    (key) => input.answers[key],
  );
  return measureAnswers(input, askedKeys);
}

/** Jev's side of a comparison, fixed when Jev answered. */
interface JevShadowSide {
  outcome: JevShadowOutcome;
  answers: JevAnswerMetrics[];
  trialAnswers: JevAnswerMetrics[];
}

function compareWithFallback(
  logger: ShadowLogger,
  input: JevShadowInput,
  { outcome, answers, trialAnswers }: JevShadowSide,
  fallbackText: string,
  fallbackProvider: string | null,
): void {
  const jevResult = contractResult(input.jevOutput);
  const fallbackResult = parseFallbackResult(fallbackText);
  if (!jevResult || !fallbackResult) return;
  const comparison = input.shadow.compare(jevResult, fallbackResult);
  if (!comparison) return;
  logger.log(
    formatJevDecisionShadowRecord({
      decision: input.decision,
      outcome,
      confidence: input.confidence,
      answers,
      trialAnswers,
      fallbackProvider,
      comparison,
    }),
  );
}

/** Which shadow outcome a fallback answer is compared as; null = no comparison. */
function comparedOutcome(input: JevShadowInput): JevShadowOutcome | null {
  if (input.outcome === JEV_OUTCOMES.BELOW_THRESHOLD)
    return JEV_OUTCOMES.BELOW_THRESHOLD;
  if (input.outcome === JEV_OUTCOMES.ACCEPTED && input.isAuditSampled)
    return JEV_OUTCOMES.ACCEPTED;
  return null;
}

/**
 * Logs `[JEV-ANSWER-METRICS]` now and, when Jev was below threshold or its
 * accepted answer is audited, returns the comparer that logs
 * `[JEV-DECISION-SHADOW]` once the fallback answers.
 */
export function startJevDecisionShadow(
  logger: ShadowLogger,
  input: JevShadowInput,
): JevFallbackComparer {
  return runSafely(logger, input.decision, NO_FALLBACK_COMPARISON, () => {
    const answers = measureUsedAnswers(input);
    const trialAnswers = measureTrialAnswers(input);
    logger.log(
      formatJevAnswerMetricsRecord({
        decision: input.decision,
        outcome: input.outcome,
        confidence: input.confidence,
        threshold: input.threshold,
        answers,
        trialAnswers,
      }),
    );
    const outcome = comparedOutcome(input);
    if (!outcome) return NO_FALLBACK_COMPARISON;
    return (fallbackText, fallbackProvider) =>
      runSafely(logger, input.decision, undefined, () =>
        compareWithFallback(
          logger,
          input,
          { outcome, answers, trialAnswers },
          fallbackText,
          fallbackProvider,
        ),
      );
  });
}
