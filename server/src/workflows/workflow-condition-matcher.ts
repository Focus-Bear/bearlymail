import { SENDER_NAME_MATCH } from "../constants/workflow-condition.constants";
import { matchPattern } from "../summarization/pattern-matcher";
import { WorkflowCondition } from "./types/workflow.types";

/** A display name wrapped in quotes, as some providers store it. */
const WRAPPING_QUOTES = /^(["'])(.*)\1$/;
const WHITESPACE_RUN = /\s+/g;

/** Body characters a workflow condition is evaluated against. */
export const WORKFLOW_MAX_BODY_CHARS = 4000;

/** The email fields a workflow condition is evaluated against. */
export interface WorkflowMatchInput {
  from: string;
  /** Sender display name ("" when the email has none). */
  fromName: string;
  subject: string;
  /** Cleaned body text, already truncated to what the engine evaluates. */
  body: string;
  category: string;
  priority: string;
}

function matchesAnyPattern(value: string, patterns: string[] | undefined) {
  if (!patterns || patterns.length === 0) return true;
  return patterns.some((pattern) => matchPattern(value, pattern));
}

/**
 * A display name as a person reads it: outer quotes dropped and whitespace
 * collapsed, so `"Meetup  Group"` and `Meetup Group` are the same sender.
 */
export function normalizeSenderName(name: string): string {
  const collapsed = name.trim().replace(WHITESPACE_RUN, " ");
  const unquoted = WRAPPING_QUOTES.exec(collapsed)?.[2] ?? collapsed;
  return unquoted.trim();
}

function isSameSenderName(name: string, expected: string): boolean {
  return (
    normalizeSenderName(name).toLowerCase() ===
    normalizeSenderName(expected).toLowerCase()
  );
}

function matchesSenderName(
  fromName: string,
  condition: WorkflowCondition,
): boolean {
  const patterns = condition.fromNamePatterns;
  if (!patterns || patterns.length === 0) return true;
  if (condition.fromNameMatch === SENDER_NAME_MATCH.EXACT) {
    return patterns.some((pattern) => isSameSenderName(fromName, pattern));
  }
  return matchesAnyPattern(normalizeSenderName(fromName), patterns);
}

function matchesAnyValue<T>(value: T, allowed: T[] | undefined): boolean {
  return !allowed || allowed.length === 0 || allowed.includes(value);
}

/**
 * Deterministic part of a workflow condition: every non-empty pattern list must
 * match (AND across fields, OR within a field). An empty list means "any".
 *
 * Shared by the live engine (`WorkflowsService`) and by anything that simulates
 * a rule over past mail (the auto-archive proposal safeguard), so a simulation
 * can never disagree with what the engine will actually do.
 */
export function matchesWorkflowCondition(
  condition: WorkflowCondition,
  input: WorkflowMatchInput,
): boolean {
  return (
    matchesAnyPattern(input.from, condition.fromPatterns) &&
    matchesSenderName(input.fromName, condition) &&
    matchesAnyPattern(input.subject, condition.subjectPatterns) &&
    matchesAnyPattern(input.body, condition.bodyPatterns) &&
    matchesAnyValue(input.category, condition.categories) &&
    matchesAnyValue(
      input.priority,
      condition.priorityLevels as string[] | undefined,
    )
  );
}
