import { JEV_DECISION_PROVIDER } from "../../constants/ai-decision-provider.constants";
import {
  JEV,
  JEV_ACCEPTED_AUDIT,
  JEV_DECISIONS,
} from "../../constants/jev.constants";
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
import { LLM_OP_UNKNOWN } from "../llm-operations";
import { reportProvider } from "../provider-report.util";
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
  /** Call with the fallback's text so Jev's answer is shadow-logged against it. */
  compareWithFallback: JevFallbackComparer;
  /**
   * An accepted answer picked for the JEV_ACCEPTED_AUDIT sample: the caller
   * should still run the fallback in the background and compare it.
   */
  isAuditSampled: boolean;
}

interface JevVerdict {
  outcome: JevOutcome;
  confidence: number | null;
}

interface JevShadowStart {
  compareWithFallback: JevFallbackComparer;
  isAuditSampled: boolean;
}

const NO_SHADOW: JevShadowStart = {
  compareWithFallback: NO_FALLBACK_COMPARISON,
  isAuditSampled: false,
};

const NO_JEV_ANSWER: JevDecisionAttempt = { output: null, ...NO_SHADOW };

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
    if (!decision || !credentials || !this.isEnabled()) return NO_JEV_ANSWER;
    const { apiKey } = credentials;
    try {
      const definition = this.definitionFor(decision);
      const response = await this.ask(
        request,
        definition.questions(decision.input),
        apiKey,
        userId,
      );
      const outcome = definition.compose(decision.input, response.answers);
      const verdict = this.judge(outcome, response, definition.minConfidence);
      logJevConfidence(this.logger, {
        decision: decision.kind,
        outcome: verdict.outcome,
        confidence: verdict.confidence,
        threshold: definition.minConfidence,
      });
      const shadow = this.startShadow(
        decision.kind,
        definition,
        verdict,
        response,
        outcome,
      );
      if (verdict.outcome !== JEV_OUTCOMES.ACCEPTED) {
        return { output: null, ...shadow };
      }
      const output = JSON.stringify(outcome.output);
      return {
        output: reportProvider(request, JEV_DECISION_PROVIDER, output),
        ...shadow,
      };
    } catch (error) {
      if (isAuthFailure(error)) credentials.onRejected?.();
      // Vendor errors may contain email data; keep fallback logs content-free.
      this.logger.warn(
        `Jev ${decision.kind} decision unavailable; using the LLM fallback`,
      );
      return NO_JEV_ANSWER;
    }
  }

  /** Calibration logging for decisions that opt in; never affects acceptance. */
  private startShadow(
    kind: JevDecisionRequest["kind"],
    definition: JevDecisionDefinition<JevDecisionRequest["input"]>,
    verdict: JevVerdict,
    response: JevResponse,
    outcome: JevDecisionOutcome,
  ): JevShadowStart {
    if (!definition.shadow) return NO_SHADOW;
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
      isAuditSampled:
        isAuditSampled && compareWithFallback !== NO_FALLBACK_COMPARISON,
    };
  }

  private isEnabled(): boolean {
    return (
      this.getConfig(JEV_DECISIONS.ENABLED_ENV) !== ENV_BOOLEAN_STRING.FALSE
    );
  }

  // The registry is keyed by kind, so the definition always matches its input.
  private definitionFor(
    decision: JevDecisionRequest,
  ): JevDecisionDefinition<JevDecisionRequest["input"]> {
    return JEV_DECISION_REGISTRY[decision.kind] as JevDecisionDefinition<
      JevDecisionRequest["input"]
    >;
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
