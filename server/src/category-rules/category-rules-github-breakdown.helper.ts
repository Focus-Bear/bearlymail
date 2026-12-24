/**
 * Per-GitHub-fact true/false-positive breakdown of a sender's recent mail,
 * used when drafting a STRUCTURAL rule from a GitHub seed whose thread carries
 * fetched metadata (board status, state, author kind, labels).
 *
 * Each fact the seed email satisfies (`project status = QA passed`,
 * `state = merged`, `author = bot`, …) is probed as a sender + fact rule
 * against the validation windows: how many threads ALREADY filed under the
 * target category it matches (true positives) versus threads under OTHER
 * categories (false positives). A clean fact (≥1 TP, 0 FP) becomes the
 * rule's condition with no phrases at all — "board status QA passed → QA
 * passed category" is exactly such a rule. When no single fact is clean, each
 * fact is narrowed to the seed's own sub-stream (coarsest first: `github:issue`
 * + "QA passed" separates a QA-passed ISSUE from a PR on the same board; a
 * `github:pr:comment:bot` comment on a human-authored PR is a bot update, on a
 * bot-authored PR an AI-PR update), and only then are AND-pairs of different
 * facts probed (e.g. `author = bot` AND `state = merged` for an "AI PRs
 * merged" category). The whole breakdown is shown to the strong-model reviewer.
 */
import { CATEGORY_RULE_COMPOSITE } from "../constants/category-rule-composite.constants";
import type {
  CompositeCategoryRuleSpec,
  CompositeCategoryRuleSpecV3,
} from "../database/entities/category-rule.entity";
import type { GithubCategorySignals } from "../github/github-category-signals.helper";
import type { GithubFactsBreakdownEntry } from "../llm/llm-rule-sanity";
import { NOTIFICATION_SUBTYPE_SEPARATOR } from "../utils/notification-subtype.util";
import {
  countDisqualifyingFalsePositives,
  type FamilyIdByCategoryId,
} from "./category-rules-fp-tolerance.helper";
import {
  describeGithubConditions,
  GithubRuleConditions,
} from "./category-rules-github-conditions.helper";
import {
  DecryptedValidationRow,
  partitionMatchesByCategory,
} from "./category-rules-validate.helper";

export interface GithubFactsBreakdownParams {
  /** The target category's OWN recent threads (the dense true-positive window). */
  categoryRows: DecryptedValidationRow[];
  /** A broad recent sample of all categorised mail (the false-positive window). */
  broadRows: DecryptedValidationRow[];
  /** Sender patterns the rule will carry (exact or `*@domain` wildcards). */
  senderPatterns: string[];
  normaliseSender: (raw: string) => string;
  targetCategoryId: string | null;
  familyIdByCategoryId?: FamilyIdByCategoryId;
  /** The seed email's facts — only conditions it satisfies are candidates. */
  seed: GithubCategorySignals;
  /**
   * The seed's resolved GitHub sub-stream (`github:pr:comment:bot`), when
   * known — a fact that is not clean on its own is retried narrowed to it.
   */
  seedSubtype?: string;
}

/** GitHub facts, optionally narrowed to a notification sub-stream. */
export type GithubFactsConditions = GithubRuleConditions &
  Pick<CompositeCategoryRuleSpecV3, "notificationSubtypeAny">;

/** A breakdown row together with the structured condition it probed. */
export interface GithubFactsBreakdownCandidate extends GithubFactsBreakdownEntry {
  conditions: GithubFactsConditions;
  /** False positives left once same-family ones are tolerated. */
  disqualifyingFalsePositives: number;
}

export interface GithubFactsSelection {
  /** The clean condition set to pin, or null when nothing is clean. */
  conditions: GithubFactsConditions | null;
  /** Every probed fact (singles, then any pairs), for the sanity reviewer. */
  breakdown: GithubFactsBreakdownEntry[];
}

/** Minimum true positives a fact needs to be pinned by the drafted rule. */
const MIN_TRUE_POSITIVES_PER_FACT = 1;
/** False positives allowed per pinned fact: none — precision is the point. */
const MAX_FALSE_POSITIVES_PER_FACT =
  CATEGORY_RULE_COMPOSITE.RULE_MAX_ACCEPTABLE_FP;
const CONDITION_SEPARATOR = "; ";
/** Segments of the coarsest useful sub-stream pin: platform + item (`github:pr`). */
const MIN_SUBTYPE_PIN_DEPTH = 2;

/**
 * The single-fact conditions the seed satisfies, most decisive first: a board
 * status is the rarest fact, then lifecycle state, author kind, labels.
 */
export function seedGithubConditions(
  seed: GithubCategorySignals,
): GithubRuleConditions[] {
  const conditions: GithubRuleConditions[] = seed.projectStatuses.map(
    (entry) => ({
      githubProjectStatusAny: [
        { status: entry.status, project: entry.project },
      ],
    }),
  );
  if (seed.state) {
    conditions.push({ githubStateAny: [seed.state] });
  }
  if (seed.authorKind) {
    conditions.push({ githubAuthorKind: seed.authorKind });
  }
  for (const label of seed.labels) {
    conditions.push({ githubLabelsAny: [label] });
  }
  return conditions;
}

/**
 * The seed sub-stream and each coarser parent, coarsest first:
 * `github:pr:comment:bot` → `github:pr`, `github:pr:comment`,
 * `github:pr:comment:bot`. A coarser pin covers more of the category, so it is
 * tried first.
 */
export function subtypePinsCoarsestFirst(
  subtype: string | undefined,
): string[] {
  const segments = (subtype ?? "").split(NOTIFICATION_SUBTYPE_SEPARATOR);
  const pins: string[] = [];
  for (let depth = MIN_SUBTYPE_PIN_DEPTH; depth <= segments.length; depth++) {
    pins.push(segments.slice(0, depth).join(NOTIFICATION_SUBTYPE_SEPARATOR));
  }
  return pins;
}

function probeSpec(
  senderPatterns: string[],
  conditions: GithubFactsConditions,
): CompositeCategoryRuleSpec {
  return {
    v: CATEGORY_RULE_COMPOSITE.SPEC_VERSION,
    fromMatchesAny: senderPatterns,
    subjectContainsAny: [],
    bodyContainsAny: [],
    ...conditions,
  };
}

function conditionKind(conditions: GithubFactsConditions): string {
  return Object.keys(conditions).sort().join(",");
}

function isClean(candidate: GithubFactsBreakdownCandidate): boolean {
  return (
    candidate.truePositives >= MIN_TRUE_POSITIVES_PER_FACT &&
    candidate.disqualifyingFalsePositives <= MAX_FALSE_POSITIVES_PER_FACT
  );
}

/** Probes one condition set as sender + facts against both windows. */
export function tallyGithubConditions(
  params: Omit<GithubFactsBreakdownParams, "seed" | "seedSubtype">,
  conditions: GithubFactsConditions,
): GithubFactsBreakdownCandidate {
  const spec = probeSpec(params.senderPatterns, conditions);
  const truePositives = partitionMatchesByCategory(
    params.categoryRows,
    spec,
    params.normaliseSender,
    params.targetCategoryId,
  ).truePositiveRows.length;
  const { falsePositiveRows } = partitionMatchesByCategory(
    params.broadRows,
    spec,
    params.normaliseSender,
    params.targetCategoryId,
  );
  return {
    condition: describeFactsConditions(conditions, spec),
    truePositives,
    falsePositives: falsePositiveRows.length,
    disqualifyingFalsePositives: countDisqualifyingFalsePositives({
      falsePositiveCategoryIds: falsePositiveRows.map((row) => row.categoryId),
      truePositives,
      targetCategoryId: params.targetCategoryId,
      familyIdByCategoryId: params.familyIdByCategoryId,
    }),
    conditions,
  };
}

function describeFactsConditions(
  conditions: GithubFactsConditions,
  spec: CompositeCategoryRuleSpec,
): string {
  const subtypeLines = (conditions.notificationSubtypeAny ?? []).map(
    (subtype) => `notification sub-stream refines ${subtype}`,
  );
  return [...describeGithubConditions(spec), ...subtypeLines].join(
    CONDITION_SEPARATOR,
  );
}

function bestClean(
  candidates: GithubFactsBreakdownCandidate[],
): GithubFactsBreakdownCandidate | null {
  // Candidates are already in decisiveness order; a strictly higher TP count
  // wins, otherwise the more decisive fact keeps its place.
  let best: GithubFactsBreakdownCandidate | null = null;
  for (const candidate of candidates) {
    if (!isClean(candidate)) continue;
    if (best === null || candidate.truePositives > best.truePositives) {
      best = candidate;
    }
  }
  return best;
}

function pairsOfDifferentKinds(
  singles: GithubRuleConditions[],
): GithubRuleConditions[] {
  const pairs: GithubRuleConditions[] = [];
  for (let first = 0; first < singles.length; first++) {
    for (let second = first + 1; second < singles.length; second++) {
      if (conditionKind(singles[first]) === conditionKind(singles[second])) {
        continue;
      }
      pairs.push({ ...singles[first], ...singles[second] });
    }
  }
  return pairs;
}

/**
 * The probe stages, broadest first: single facts, single facts narrowed to the
 * seed's sub-stream, then AND-pairs of different facts. Later stages only run
 * when no earlier one produced a clean candidate.
 */
function probeStages(
  params: GithubFactsBreakdownParams,
): Array<() => GithubFactsConditions[]> {
  const singles = seedGithubConditions(params.seed);
  return [
    () => singles,
    () => narrowedToSubtype(params, singles),
    () => pairsOfDifferentKinds(singles),
  ];
}

/**
 * Every fact narrowed to every pin of the seed's sub-stream, coarsest pin
 * first. Empty when the sub-stream is clean on its own at any depth: the
 * sub-stream draft then authors that rule without depending on fetched
 * metadata, which a stale fetch can withhold at match time.
 */
function narrowedToSubtype(
  params: GithubFactsBreakdownParams,
  facts: GithubRuleConditions[],
): GithubFactsConditions[] {
  const pins = subtypePinsCoarsestFirst(params.seedSubtype);
  const isPinCleanAlone = pins.some((pin) =>
    isClean(tallyGithubConditions(params, { notificationSubtypeAny: [pin] })),
  );
  if (isPinCleanAlone) {
    return [];
  }
  return pins.flatMap((pin) =>
    facts.map((fact) => ({ ...fact, notificationSubtypeAny: [pin] })),
  );
}

/**
 * Probes every single fact the seed satisfies and, stage by stage (see
 * {@link probeStages}), narrower combinations until one is clean. Returns the
 * cleanest condition set (most true positives; earlier stages preferred
 * because they cover more mail) and the full evidence list, sorted strongest
 * first.
 */
export function selectCleanGithubConditions(
  params: GithubFactsBreakdownParams,
): GithubFactsSelection {
  let chosen: GithubFactsBreakdownCandidate | null = null;
  const candidates: GithubFactsBreakdownCandidate[] = [];
  for (const stage of probeStages(params)) {
    const stageCandidates = stage().map((conditions) =>
      tallyGithubConditions(params, conditions),
    );
    candidates.push(...stageCandidates);
    chosen = bestClean(stageCandidates);
    if (chosen) break;
  }
  const breakdown = candidates
    .map(({ condition, truePositives, falsePositives }) => ({
      condition,
      truePositives,
      falsePositives,
    }))
    .sort(
      (left, right) =>
        right.truePositives - left.truePositives ||
        left.condition.localeCompare(right.condition),
    );
  return { conditions: chosen?.conditions ?? null, breakdown };
}
