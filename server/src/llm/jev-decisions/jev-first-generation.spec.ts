import { LLMProvider, type LLMRequest } from "../llm.types";
import { LLM_OP_JEV_DECISION_AUDIT } from "../llm-operations";
import type { JevDecisionAttempt } from "./jev-decision-client";
import { generateJevFirst } from "./jev-first-generation";

const REQUEST: LLMRequest = {
  prompt: "Score this email.",
  operation: "analyze_priority",
};

function attempt(overrides: Partial<JevDecisionAttempt>): JevDecisionAttempt {
  return {
    output: '{"result":{"urgencyScore":50}}',
    compareWithFallback: jest.fn(),
    isAuditSampled: false,
    ...overrides,
  };
}

/** Lets the fire-and-forget audit settle. */
const settle = () => new Promise(setImmediate);

describe("generateJevFirst", () => {
  const logger = { warn: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  it("returns an accepted answer without calling the fallback outside the sample", async () => {
    const generateFallback = jest.fn();
    const jev = attempt({});

    const out = await generateJevFirst(logger, jev, REQUEST, generateFallback, {
      isAuditAllowed: true,
    });

    expect(out).toBe(jev.output);
    expect(generateFallback).not.toHaveBeenCalled();
  });

  it("audits a sampled accepted answer under its own operation and returns Jev's", async () => {
    const generateFallback = jest.fn((request: LLMRequest) => {
      request.onProviderResolved?.(LLMProvider.BEDROCK);
      return Promise.resolve('{"result":{"urgencyScore":90}}');
    });
    const jev = attempt({ isAuditSampled: true });

    const out = await generateJevFirst(logger, jev, REQUEST, generateFallback, {
      isAuditAllowed: true,
    });
    await settle();

    expect(out).toBe(jev.output);
    expect(generateFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: LLM_OP_JEV_DECISION_AUDIT,
        jevDecision: undefined,
      }),
    );
    expect(jev.compareWithFallback).toHaveBeenCalledWith(
      '{"result":{"urgencyScore":90}}',
      LLMProvider.BEDROCK,
    );
  });

  it("never reports the audit's provider to the caller", async () => {
    const onProviderResolved = jest.fn();
    const generateFallback = jest.fn((request: LLMRequest) => {
      request.onProviderResolved?.(LLMProvider.BEDROCK);
      return Promise.resolve("{}");
    });

    await generateJevFirst(
      logger,
      attempt({ isAuditSampled: true }),
      { ...REQUEST, onProviderResolved },
      generateFallback,
      { isAuditAllowed: true },
    );
    await settle();

    expect(onProviderResolved).not.toHaveBeenCalled();
  });

  it("skips the audit when it may not spend the user's key", async () => {
    const generateFallback = jest.fn();

    await generateJevFirst(
      logger,
      attempt({ isAuditSampled: true }),
      REQUEST,
      generateFallback,
      { isAuditAllowed: false },
    );

    expect(generateFallback).not.toHaveBeenCalled();
  });

  it("keeps Jev's answer and warns content-free when the audit fails", async () => {
    const generateFallback = jest
      .fn()
      .mockRejectedValue(new Error("Please pay invoice 104"));

    const out = await generateJevFirst(
      logger,
      attempt({ isAuditSampled: true }),
      REQUEST,
      generateFallback,
      { isAuditAllowed: true },
    );
    await settle();

    expect(out).toBe('{"result":{"urgencyScore":50}}');
    expect(logger.warn).toHaveBeenCalledWith(
      expect.not.stringContaining("invoice"),
    );
  });

  it("returns the fallback's answer and compares it when Jev declined", async () => {
    const jev = attempt({ output: null });
    const generateFallback = jest.fn((request: LLMRequest) => {
      request.onProviderResolved?.(LLMProvider.GEMINI);
      return Promise.resolve('{"result":{"urgencyScore":40}}');
    });

    const out = await generateJevFirst(logger, jev, REQUEST, generateFallback, {
      isAuditAllowed: true,
    });

    expect(out).toBe('{"result":{"urgencyScore":40}}');
    expect(generateFallback).toHaveBeenCalledWith(
      expect.objectContaining({ operation: "analyze_priority" }),
    );
    expect(jev.compareWithFallback).toHaveBeenCalledWith(
      '{"result":{"urgencyScore":40}}',
      LLMProvider.GEMINI,
    );
  });
});
