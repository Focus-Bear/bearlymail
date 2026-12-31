/**
 * Unit tests for the two-stage phishing verdict flow:
 * the cheap primary model (Nova Micro in prod) over-flags, so banner-worthy
 * verdicts (medium/high) must be confirmed on Gemini before they stand.
 */
import { Test, TestingModule } from "@nestjs/testing";

import { JEV_DECISION_KINDS } from "../constants/jev.constants";
import {
  PHISHING_RED_FLAGS,
  PHISHING_THREAD_MESSAGE_PREFIX,
} from "../constants/phishing.constants";
import { wrapWithCiscoSecureEmail } from "../summarization/__fixtures__/phishing-emails.fixture";
import {
  EMPTY_PHISHING_SIGNALS,
  PhishingSignals,
} from "../summarization/phishing-detection.service";
import { LLMProvider } from "./llm.types";
import { LLMCoreService } from "./llm-core.service";
import { LLMSummarizationService } from "./llm-summarization.service";

const SIGNALS: PhishingSignals = {
  ...EMPTY_PHISHING_SIGNALS,
  hasDomainMismatch: true,
  senderDomain: "evil.xyz",
  linkedDomains: ["evil.xyz"],
  suspiciousKeywords: ["urgency language"],
  rawScore: 4,
};

const MEDIUM_VERDICT = {
  is_phishing: true,
  confidence: "medium" as const,
  reason: "Urgency plus mismatched domain",
};

describe("LLMSummarizationService.confirmPhishingVerdict", () => {
  let service: LLMSummarizationService;
  let mockCore: jest.Mocked<
    Pick<
      LLMCoreService,
      "generateText" | "getAvailableProviders" | "getDefaultProvider"
    >
  >;

  beforeEach(async () => {
    mockCore = {
      generateText: jest.fn(),
      getAvailableProviders: jest.fn().mockReturnValue([LLMProvider.GEMINI]),
      getDefaultProvider: jest.fn().mockReturnValue(LLMProvider.BEDROCK),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LLMSummarizationService,
        { provide: LLMCoreService, useValue: mockCore },
      ],
    }).compile();
    service = module.get(LLMSummarizationService);
  });

  it("passes through null, non-phishing, and low-confidence verdicts without an LLM call", async () => {
    expect(
      await service.confirmPhishingVerdict({
        verdict: null,
        emailBody: "body",
        emailSubject: "subject",
        phishingSignals: SIGNALS,
        primaryProvider: undefined,
      }),
    ).toBeNull();
    const notPhishing = { ...MEDIUM_VERDICT, is_phishing: false };
    expect(
      await service.confirmPhishingVerdict({
        verdict: notPhishing,
        emailBody: "body",
        emailSubject: "subject",
        phishingSignals: SIGNALS,
        primaryProvider: undefined,
      }),
    ).toEqual(notPhishing);
    const low = { ...MEDIUM_VERDICT, confidence: "low" as const };
    expect(
      await service.confirmPhishingVerdict({
        verdict: low,
        emailBody: "body",
        emailSubject: "subject",
        phishingSignals: SIGNALS,
        primaryProvider: undefined,
      }),
    ).toEqual(low);
    expect(mockCore.generateText).not.toHaveBeenCalled();
  });

  it("clears a medium verdict when Gemini judges the email legitimate", async () => {
    mockCore.generateText.mockResolvedValueOnce(
      JSON.stringify({ phishing: null }),
    );
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toBeNull();
    expect(mockCore.generateText).toHaveBeenCalledTimes(1);
    const [, providerArg] = mockCore.generateText.mock.calls[0];
    expect(providerArg).toBe(LLMProvider.GEMINI);
  });

  it("keeps a verdict Gemini confirms, using Gemini's confidence and reason", async () => {
    mockCore.generateText.mockResolvedValueOnce(
      JSON.stringify({
        phishing: {
          is_phishing: true,
          confidence: "high",
          reason: "Lookalike domain",
        },
      }),
    );
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toEqual({
      is_phishing: true,
      confidence: "high",
      reason: "Lookalike domain",
    });
  });

  it("keeps the primary verdict when the confirmation call fails (fail-open)", async () => {
    mockCore.generateText.mockRejectedValueOnce(new Error("rate limited"));
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toEqual(MEDIUM_VERDICT);
  });

  it("keeps the primary verdict when the confirmation response is unparseable", async () => {
    mockCore.generateText.mockResolvedValueOnce("not json at all");
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toEqual(MEDIUM_VERDICT);
  });

  it("skips confirmation when Gemini is not configured", async () => {
    mockCore.getAvailableProviders.mockReturnValue([LLMProvider.OPENAI]);
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toEqual(MEDIUM_VERDICT);
    expect(mockCore.generateText).not.toHaveBeenCalled();
  });

  it("skips confirmation when the primary check already ran on Gemini", async () => {
    const result = await service.confirmPhishingVerdict({
      verdict: MEDIUM_VERDICT,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: SIGNALS,
      primaryProvider: LLMProvider.GEMINI,
    });
    expect(result).toEqual(MEDIUM_VERDICT);
    expect(mockCore.generateText).not.toHaveBeenCalled();
  });
});

describe("LLMSummarizationService — deterministic pre-check verdicts", () => {
  const DETERMINISTIC = {
    confidence: "high" as const,
    reason:
      "The sender name claims to be Twilio SendGrid but the email comes from pylott.io.",
  };
  const RED_FLAG_SIGNALS: PhishingSignals = {
    ...EMPTY_PHISHING_SIGNALS,
    senderDomain: "pylott.io",
    redFlags: [PHISHING_RED_FLAGS.BRAND_IMPERSONATION],
  };
  let service: LLMSummarizationService;
  let generateText: jest.Mock;

  beforeEach(async () => {
    generateText = jest.fn();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LLMSummarizationService,
        {
          provide: LLMCoreService,
          useValue: {
            generateText,
            getAvailableProviders: () => [LLMProvider.GEMINI],
            getDefaultProvider: () => LLMProvider.BEDROCK,
          },
        },
      ],
    }).compile();
    service = module.get(LLMSummarizationService);
  });

  it("returns the deterministic verdict without asking the model (so it cannot clear it)", async () => {
    const result = await service.checkPhishingOnly("body", "subject", {
      ...RED_FLAG_SIGNALS,
      deterministicVerdict: DETERMINISTIC,
    });
    expect(result).toEqual({ is_phishing: true, ...DETERMINISTIC });
    expect(generateText).not.toHaveBeenCalled();
  });

  it("does not send a deterministic verdict to the confirmation model", async () => {
    const verdict = { is_phishing: true, ...DETERMINISTIC };
    const result = await service.confirmPhishingVerdict({
      verdict,
      emailBody: "body",
      emailSubject: "subject",
      phishingSignals: {
        ...RED_FLAG_SIGNALS,
        deterministicVerdict: DETERMINISTIC,
      },
      primaryProvider: LLMProvider.BEDROCK,
    });
    expect(result).toEqual(verdict);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("never lets Jev clear an email that carries a red flag", async () => {
    generateText.mockResolvedValue(JSON.stringify({ phishing: null }));
    await service.checkPhishingOnly("body", "subject", RED_FLAG_SIGNALS);
    const [request] = generateText.mock.calls[0];
    expect(request.jevDecision).toBeUndefined();
  });

  it("still lets Jev clear an email with no red flags", async () => {
    generateText.mockResolvedValue(JSON.stringify({ phishing: null }));
    await service.checkPhishingOnly("body", "subject", EMPTY_PHISHING_SIGNALS);
    const [request] = generateText.mock.calls[0];
    expect(request.jevDecision?.kind).toBe(
      JEV_DECISION_KINDS.PHISHING_CLEARANCE,
    );
  });

  it("tells a clean answer (null) apart from a failed check (undefined)", async () => {
    generateText.mockResolvedValueOnce(JSON.stringify({ phishing: null }));
    await expect(
      service.checkPhishingOnly("body", "subject", EMPTY_PHISHING_SIGNALS),
    ).resolves.toBeNull();

    generateText.mockRejectedValueOnce(new Error("rate limited"));
    await expect(
      service.checkPhishingOnly("body", "subject", EMPTY_PHISHING_SIGNALS),
    ).resolves.toBeUndefined();
  });

  it("shows the model where gateway-wrapped links go, not the gateway", async () => {
    generateText.mockResolvedValue(JSON.stringify({ phishing: null }));
    const destination = "https://meet.google.com/aaa-bbbb-ccc";
    const body = `Join the meeting: ${wrapWithCiscoSecureEmail(destination)}`;

    await service.checkPhishingOnly(body, "subject", EMPTY_PHISHING_SIGNALS);

    const [request] = generateText.mock.calls[0];
    expect(request.prompt).toContain(destination);
    expect(request.prompt).not.toContain("secure-web.cisco.com");
  });
});

describe("LLMSummarizationService — judging only what others wrote", () => {
  let service: LLMSummarizationService;
  let generateText: jest.Mock;

  beforeEach(async () => {
    generateText = jest
      .fn()
      .mockResolvedValue(JSON.stringify({ phishing: null }));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LLMSummarizationService,
        {
          provide: LLMCoreService,
          useValue: {
            generateText,
            getAvailableProviders: () => [LLMProvider.GEMINI],
            getDefaultProvider: () => LLMProvider.BEDROCK,
          },
        },
      ],
    }).compile();
    service = module.get(LLMSummarizationService);
  });

  it("clears a thread only the user wrote in without asking the model", async () => {
    const result = await service.checkAndConfirmPhishing({
      phishingInput: {
        emailBody: null,
        phishingSignals: EMPTY_PHISHING_SIGNALS,
      },
      emailSubject: "Reviewer access",
    });

    expect(result).toBeNull();
    expect(generateText).not.toHaveBeenCalled();
  });

  it("shows the model every message of a prepared thread, not just the text before the first sign-off", async () => {
    const threadBody = [
      `${PHISHING_THREAD_MESSAGE_PREFIX}Dana <dana@uni-example.edu>]:\n"""\nAll good, I'm in.\n\nThanks,\nDana\n"""`,
      `${PHISHING_THREAD_MESSAGE_PREFIX}Lee <lee@uni-example.edu>]:\n"""\nAdding Dana to this thread.\n"""`,
    ].join("\n\n");

    await service.checkPhishingOnly(
      threadBody,
      "Reviewer access",
      EMPTY_PHISHING_SIGNALS,
    );

    const [request] = generateText.mock.calls[0];
    expect(request.prompt).toContain("Adding Dana to this thread.");
    expect(request.prompt).toContain("Only the messages other people wrote");
  });

  it("tells the model which links the user shared themselves", async () => {
    await service.checkPhishingOnly("All good, I'm in.", "Reviewer access", {
      ...EMPTY_PHISHING_SIGNALS,
      userMessageCount: 1,
      userSharedLinkDomains: ["review-portal.owner-example.workers.dev"],
    });

    const [request] = generateText.mock.calls[0];
    expect(request.prompt).toContain(
      "Link domains the user shared themselves in this thread (trusted): review-portal.owner-example.workers.dev",
    );
  });

  it("leaves the user-thread lines out when the user has not written in the thread", async () => {
    await service.checkPhishingOnly("Hello", "Subject", EMPTY_PHISHING_SIGNALS);

    const [request] = generateText.mock.calls[0];
    expect(request.prompt).not.toContain("Messages the user sent");
  });
});
