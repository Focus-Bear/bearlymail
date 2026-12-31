import { JEV_DECISION_PROVIDER } from "../../constants/ai-decision-provider.constants";
import {
  JEV,
  JEV_ACCEPTED_AUDIT,
  JEV_DECISIONS,
  JEV_DISABLED_DECISION_KINDS,
} from "../../constants/jev.constants";
import { estimateCostUsd } from "../../constants/llm-pricing.constants";
import { ENV_BOOLEAN_STRING } from "../../constants/service-constants";
import type {
  LoggerPort,
  TokenUsageSink,
} from "../../shared/email-intelligence/ports";
import {
  JEV_OUTCOMES,
  type JevOutcome,
  logJevConfidence,
} from "../jev-confidence-log";
import type { JevQuestion, JevResponse } from "../jev-system-one";
import { requestJev } from "../jev-system-one";
import type { LLMRequest } from "../llm.types";
import { LLM_OP_JEV_DECISION_AUDIT, LLM_OP_UNKNOWN } from "../llm-operations";
import { reportProvider, trackResolvedProvider } from "../provider-report.util";
import { isAuthFailure, type JevCredentials } from "../user-ai-routing";
import { jevAnswerConfidence } from "./jev-answer.helpers";
import { JEV_DECISION_REGISTRY } from "./jev-decision.registry";
import type {
  JevDecisionDefinition,
  JevDecisionOutcome,
  JevDecisionRequest,
} from "./jev-decision.types";
import {
  type JevFallbackComparer,
  NO_FALLBACK_COMPARISON,
  startJevDecisionShadow,
} from "./jev-decision-shadow";
import {
  JEV_NOT_ASKED,
  JEV_ROUTE_NO_ANSWER,
  JEV_ROUTE_OUTCOMES,
  type JevAttemptTelemetry,
  logJevRoute,
} from "./jev-route-log";

/**
 * The policy and input go in state once; repeating them in every question
 * multiplies input tokens by the question count.
 */
export function buildDecisionState(
  request: Pick<LLMRequest, "prompt" | "systemPrompt">,
) {
  return {
    note: JEV_DECISIONS.POLICY_NOTE,
    policyAndInput: [request.systemPrompt, request.prompt]
      .filter(Boolean)
      .join("\n\n"),
  };
}

export function withPolicyReference(
  questions: Record<string, JevQuestion>,
): Record<string, JevQuestion> {
  return Object.fromEntries(
    Object.entries(questions).map(([key, question]) => [
      key,
      {
        ...question,
        instructions: `${question.instructions}\n${JEV_DECISIONS.POLICY_REFERENCE}`,
      },
    ]),
  );
}

type ConfigReader = (key: string) => string | undefined;

export interface JevDecisionAttempt {
  /** Jev's answer in the caller's JSON contract; null means run the LLM fallback. */
  output: string | null;
  /** Call with the fallback's text so a below-threshold answer is shadow-logged against it. */
  compareWithFallback: JevFallbackComparer;
  /** Whether Jev was asked, how it went, and its latency and cost. */
  jev: JevAttemptTelemetry;
  /**
   * Runs the LLM fallback with `generate`, shadow-compares its answer and
   * writes the request's `[JEV-ROUTE]` line (also when the fallback throws).
   */
  runFallback(generate: JevFallbackGenerator): Promise<string>;
  /**
   * For an accepted answer or unsure default picked for the JEV_ACCEPTED_AUDIT
   * sample, runs the fallback with `generate` in the background and
   * shadow-logs whether it agreed; otherwise does nothing. Never waits,
   * throws, or reports a provider.
   */
  auditAccepted(generate: JevFallbackGenerator): void;
}

/** Generates the LLM fallback's answer for a request, without Jev. */
export type JevFallbackGenerator = (request: LLMRequest) => Promise<string>;

type JevAttemptResult = Omit<
  JevDecisionAttempt,
  "runFallback" | "auditAccepted"
> & {
  /** An accepted answer or unsure default picked for the JEV_ACCEPTED_AUDIT sample. */
  isAuditSampled: boolean;
};

interface JevVerdict {
  outcome: JevOutcome;
  confidence: number | null;
}

type AnyJevDecisionDefinition = JevDecisionDefinition<
  JevDecisionRequest["input"]
>;

const NO_JEV_ANSWER: JevAttemptResult = {
  output: null,
  compareWithFallback: NO_FALLBACK_COMPARISON,
  jev: JEV_NOT_ASKED,
  isAuditSampled: false,
};

const NO_AUDIT = () => undefined;

/**
 * True when typed Jev decisions can run: the TypeSafe key is configured and
 * the `JEV_DECISIONS_ENABLED` kill switch is not off.
 */
export function isJevDecisionsAvailable(getConfig: ConfigReader): boolean {
  return (
    !!getConfig(JEV.API_KEY_ENV) &&
    getConfig(JEV_DECISIONS.ENABLED_ENV) !== ENV_BOOLEAN_STRING.FALSE
  );
}

/**
 * Every decision asks Jev unless the global `JEV_DECISIONS_ENABLED` kill
 * switch is off or its kind is in `JEV_DISABLED_DECISION_KINDS`.
 */
export function isJevDecisionEnabled(
  getConfig: ConfigReader,
  kind: JevDecisionRequest["kind"],
  disabledKinds: ReadonlySet<string> = JEV_DISABLED_DECISION_KINDS,
): boolean {
  if (getConfig(JEV_DECISIONS.ENABLED_ENV) === ENV_BOOLEAN_STRING.FALSE)
    return false;
  return !disabledKinds.has(kind);
}

function jevCostUsd(response: JevResponse): number | null {
  return estimateCostUsd(
    JEV.PROVIDER,
    response.model,
    response.usage.input_tokens,
    response.usage.output_tokens,
  );
}

/**
 * Tries Jev before an LLM request that carries a `jevDecision`. Its output is
 * the JSON text the caller already parses when Jev is confident and no
 * generated text is needed; otherwise null, and the original LLM call runs
 * unchanged.
 */
export class JevDecisionClient {
  constructor(
    private readonly getConfig: ConfigReader,
    private readonly logger: Pick<LoggerPort, "warn" | "log">,
    private readonly tokenUsage: TokenUsageSink,
    private readonly random: () => number = Math.random,
  ) {}

  /**
   * `credentials` is the TypeSafe key this call may use (the user's own or
   * BearlyMail's — see selectJevCredentials); null skips Jev.
   */
  async decide(
    request: LLMRequest,
    userId: string | undefined,
    credentials: JevCredentials | null,
  ): Promise<JevDecisionAttempt> {
    const decision = request.jevDecision;
    if (!decision)
      return {
        ...NO_JEV_ANSWER,
        runFallback: (generate) => generate(request),
        auditAccepted: NO_AUDIT,
      };
    const attempt = await this.attempt(request, decision, userId, credentials);
    if (attempt.output !== null)
      this.logRoute(request, attempt.jev, JEV_DECISION_PROVIDER, null);
    return {
      ...attempt,
      runFallback: (generate) => this.runFallback(request, attempt, generate),
      auditAccepted: attempt.isAuditSampled
        ? (generate) => this.auditAccepted(request, attempt, generate)
        : NO_AUDIT,
    };
  }

  /**
   * Content-free on failure: provider errors may hold email data. The audit
   * is costed under its own operation and is not a routing decision, so it
   * writes no `[JEV-ROUTE]` line.
   */
  private auditAccepted(
    request: LLMRequest,
    attempt: JevAttemptResult,
    generate: JevFallbackGenerator,
  ): void {
    const tracked = trackResolvedProvider({
      ...request,
      operation: LLM_OP_JEV_DECISION_AUDIT,
      jevDecision: undefined,
      onProviderResolved: undefined,
    });
    generate(tracked.request)
      .then((text) =>
        attempt.compareWithFallback(text, tracked.resolvedProvider()),
      )
      .catch(() => {
        this.logger.warn(
          "Jev accepted-decision audit failed; Jev's answer stands",
        );
      });
  }

  private async runFallback(
    request: LLMRequest,
    attempt: JevAttemptResult,
    generate: JevFallbackGenerator,
  ): Promise<string> {
    const tracked = trackResolvedProvider(request);
    const startedAt = Date.now();
    try {
      const text = await generate(tracked.request);
      attempt.compareWithFallback(text, tracked.resolvedProvider());
      return text;
    } finally {
      this.logRoute(
        request,
        attempt.jev,
        tracked.resolvedProvider() ?? JEV_ROUTE_NO_ANSWER,
        Date.now() - startedAt,
      );
    }
  }

  private async attempt(
    request: LLMRequest,
    decision: JevDecisionRequest,
    userId: string | undefined,
    credentials: JevCredentials | null,
  ): Promise<JevAttemptResult> {
    const definition = this.definitionFor(decision);
    const isEnabled = isJevDecisionEnabled(this.getConfig, decision.kind);
    if (!credentials || !isEnabled) return NO_JEV_ANSWER;
    const startedAt = Date.now();
    try {
      return await this.answer(request, decision, definition, {
        apiKey: credentials.apiKey,
        userId,
        startedAt,
      });
    } catch (error) {
      if (isAuthFailure(error)) credentials.onRejected?.();
      // Vendor errors may contain email data; keep fallback logs content-free.
      this.logger.warn(
        `Jev ${decision.kind} decision unavailable; using the LLM fallback`,
      );
      return {
        ...NO_JEV_ANSWER,
        jev: {
          outcome: JEV_ROUTE_OUTCOMES.ERROR,
          latencyMs: Date.now() - startedAt,
          costUsd: null,
        },
      };
    }
  }

  /** One content-free `[JEV-ROUTE]` line per request that carries a decision. */
  private logRoute(
    request: LLMRequest,
    jev: JevAttemptTelemetry,
    answeredBy: string,
    fallbackMs: number | null,
  ): void {
    if (!request.jevDecision) return;
    logJevRoute(this.logger, {
      decision: request.jevDecision.kind,
      operation: request.operation || LLM_OP_UNKNOWN,
      answeredBy,
      jev,
      fallbackMs,
    });
  }

  private async answer(
    request: LLMRequest,
    decision: JevDecisionRequest,
    definition: AnyJevDecisionDefinition,
    call: { apiKey: string; userId: string | undefined; startedAt: number },
  ): Promise<JevAttemptResult> {
    const response = await this.ask(
      request,
      definition.questions(decision.input),
      call.apiKey,
      call.userId,
    );
    const outcome = definition.compose(decision.input, response.answers);
    const verdict = this.judge(outcome, response, definition.minConfidence);
    logJevConfidence(this.logger, {
      decision: decision.kind,
      outcome: verdict.outcome,
      confidence: verdict.confidence,
      threshold: definition.minConfidence,
    });
    const { compareWithFallback, isAuditSampled } = this.startShadow(
      decision.kind,
      definition,
      verdict,
      response,
      outcome,
    );
    const jev: JevAttemptTelemetry = {
      outcome: verdict.outcome,
      latencyMs: Date.now() - call.startedAt,
      costUsd: jevCostUsd(response),
    };
    if (
      verdict.outcome === JEV_OUTCOMES.BELOW_THRESHOLD &&
      definition.unsureOutput
    ) {
      return this.unsureDefault(
        request,
        definition.unsureOutput(decision.input),
        compareWithFallback,
        jev,
      );
    }
    if (verdict.outcome !== JEV_OUTCOMES.ACCEPTED) {
      return { ...NO_JEV_ANSWER, compareWithFallback, jev };
    }
    const output = JSON.stringify(outcome.output);
    return {
      ...NO_JEV_ANSWER,
      output: reportProvider(request, JEV_DECISION_PROVIDER, output),
      compareWithFallback,
      jev,
      isAuditSampled,
    };
  }

  /**
   * Answers with the decision's default instead of the fallback. A sample is
   * still checked against the fallback in the background, so the
   * below-threshold shadow comparison that calibrates the threshold keeps
   * flowing.
   */
  private unsureDefault(
    request: LLMRequest,
    unsureOutput: unknown,
    compareWithFallback: JevFallbackComparer,
    jev: JevAttemptTelemetry,
  ): JevAttemptResult {
    const output = JSON.stringify(unsureOutput);
    return {
      output: reportProvider(request, JEV_DECISION_PROVIDER, output),
      compareWithFallback,
      jev: { ...jev, outcome: JEV_ROUTE_OUTCOMES.UNSURE_DEFAULT },
      isAuditSampled:
        compareWithFallback !== NO_FALLBACK_COMPARISON &&
        this.random() < JEV_ACCEPTED_AUDIT.sampleRate(),
    };
  }

  /** Calibration logging for decisions that opt in; never affects acceptance. */
  private startShadow(
    kind: JevDecisionRequest["kind"],
    definition: AnyJevDecisionDefinition,
    verdict: JevVerdict,
    response: JevResponse,
    outcome: JevDecisionOutcome,
  ): Pick<JevAttemptResult, "compareWithFallback" | "isAuditSampled"> {
    if (!definition.shadow)
      return {
        compareWithFallback: NO_FALLBACK_COMPARISON,
        isAuditSampled: false,
      };
    const isAuditSampled =
      verdict.outcome === JEV_OUTCOMES.ACCEPTED &&
      this.random() < JEV_ACCEPTED_AUDIT.sampleRate();
    const compareWithFallback = startJevDecisionShadow(this.logger, {
      decision: kind,
      shadow: definition.shadow,
      outcome: verdict.outcome,
      confidence: verdict.confidence,
      threshold: definition.minConfidence,
      answers: response.answers,
      usedKeys: outcome.usedKeys,
      jevOutput: outcome.output,
      isAuditSampled,
    });
    return {
      compareWithFallback,
      // A failed metrics step returns no comparer; an audit could log nothing.
      isAuditSampled:
        isAuditSampled && compareWithFallback !== NO_FALLBACK_COMPARISON,
    };
  }

  // The registry is keyed by kind, so the definition always matches its input.
  private definitionFor(
    decision: JevDecisionRequest,
  ): AnyJevDecisionDefinition {
    return JEV_DECISION_REGISTRY[decision.kind] as AnyJevDecisionDefinition;
  }

  private async ask(
    request: LLMRequest,
    questions: Record<string, JevQuestion>,
    apiKey: string,
    userId?: string,
  ): Promise<JevResponse> {
    const startedAt = Date.now();
    const response = await requestJev(
      {
        state: buildDecisionState(request),
        model: this.getConfig(JEV.MODEL_ENV) || JEV.DEFAULT_MODEL,
        questions: withPolicyReference(questions),
      },
      apiKey,
    );
    await this.tokenUsage.logUsage({
      userId: userId || request.userId,
      operation: request.operation || LLM_OP_UNKNOWN,
      provider: JEV.PROVIDER,
      model: response.model,
      promptTokens: response.usage.input_tokens,
      completionTokens: response.usage.output_tokens,
      totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      durationMs: Date.now() - startedAt,
    });
    return response;
  }

  /** The weakest answer the decision relied on decides whether Jev's result is trusted. */
  private judge(
    outcome: JevDecisionOutcome,
    response: JevResponse,
    minConfidence: number,
  ): JevVerdict {
    const confidences = outcome.usedKeys.map((key) =>
      jevAnswerConfidence(response.answers[key]),
    );
    const confidence = confidences.length ? Math.min(...confidences) : null;
    if (outcome.generationRequired)
      return { outcome: JEV_OUTCOMES.NEEDS_GENERATION, confidence };
    if (confidence !== null && confidence < minConfidence)
      return { outcome: JEV_OUTCOMES.BELOW_THRESHOLD, confidence };
    return { outcome: JEV_OUTCOMES.ACCEPTED, confidence };
  }
}
