import { HttpStatus, Logger, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter } from "events";

import { JEV_DECISION_PROVIDER } from "../constants/ai-decision-provider.constants";
import {
  JEV,
  JEV_ACCEPTED_AUDIT,
  JEV_DECISION_KINDS,
  JEV_DECISIONS,
  JEV_PRIORITY_LEVELS,
} from "../constants/jev.constants";
import { ENV_BOOLEAN_STRING } from "../constants/service-constants";
import {
  USER_AI_KEY_REJECTED_CODE,
  USER_AI_PROVIDERS,
} from "../constants/user-ai-providers.constants";
import { LLMProvider, LLMRequest } from "./llm.types";
import type { CategoriseFromSummaryParams } from "./llm-categorise-summary";
import { LLMCoreService } from "./llm-core.service";
import { LLM_OP_EVALUATE_WORKFLOW_CONDITION } from "./llm-operations";
import { TokenUsageService } from "./token-usage.service";
import { UserAiKeyRejectedException } from "./user-ai-key-rejected.exception";
import { UserAiKeysService } from "./user-ai-keys.service";
import type { UserAiKeys } from "./user-ai-routing";

// --- Vendor SDK mocks ---
// Names are prefixed `mock*` so they survive jest.mock hoisting.

const mockGeminiGenerateContent = jest.fn();

const mockOpenAIChatCreate = jest.fn();
const mockOpenAIResponsesCreate = jest.fn();
/** Records the apiKey of the OpenAI client each chat call was made on. */
const mockOpenAIKeyUsed = jest.fn();

const mockAnthropicMessagesCreate = jest.fn();
/** Records the apiKey of the Anthropic client each messages call was made on. */
const mockAnthropicKeyUsed = jest.fn();

const mockBedrockSend = jest.fn();

const mockSpawn = jest.fn();
const mockSpawnSync = jest.fn();

jest.mock("child_process", () => ({
  ...jest.requireActual("child_process"),
  spawn: (...args: unknown[]) => mockSpawn(...args),
  spawnSync: (...args: unknown[]) => mockSpawnSync(...args),
}));

jest.mock("@aws-sdk/client-bedrock-runtime", () => ({
  BedrockRuntimeClient: jest
    .fn()
    .mockImplementation(() => ({ send: mockBedrockSend })),
  ConverseCommand: jest.fn().mockImplementation((input) => ({ input })),
}));

/** The mocked ConverseCommand ctor, for inspecting the Converse input. */
const bedrockConverseCommand = (
  jest.requireMock("@aws-sdk/client-bedrock-runtime") as {
    ConverseCommand: jest.Mock;
  }
).ConverseCommand;

jest.mock("@google/genai", () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGeminiGenerateContent },
  })),
}));

jest.mock("openai", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(({ apiKey }: { apiKey: string }) => ({
    chat: {
      completions: {
        create: (...args: unknown[]) => {
          mockOpenAIKeyUsed(apiKey);
          return mockOpenAIChatCreate(...args);
        },
      },
    },
    responses: {
      create: (...args: unknown[]) => {
        mockOpenAIKeyUsed(apiKey);
        return mockOpenAIResponsesCreate(...args);
      },
    },
  })),
}));

jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(({ apiKey }: { apiKey: string }) => ({
    messages: {
      create: (...args: unknown[]) => {
        mockAnthropicKeyUsed(apiKey);
        return mockAnthropicMessagesCreate(...args);
      },
    },
  })),
}));

// --- Test helpers ---

const allKeysConfig: Record<string, string | undefined> = {
  GEMINI_API_KEY: "gemini-key",
  OPENAI_API_KEY: "openai-key",
  ANTHROPIC_API_KEY: "anthropic-key",
};

function makeService(
  config: Record<string, string | undefined> = allKeysConfig,
  userKeys: UserAiKeys = {},
) {
  const configService = {
    get: jest.fn((key: string) => config[key]),
  } as unknown as ConfigService;

  const userAiKeys = {
    findKeys: jest.fn().mockResolvedValue(userKeys),
    markRejected: jest.fn().mockResolvedValue(undefined),
  };

  const tokenUsageService = {
    logUsage: jest.fn().mockResolvedValue(undefined),
  } as unknown as TokenUsageService;

  const service = new LLMCoreService(
    configService,
    userAiKeys as unknown as UserAiKeysService,
    tokenUsageService,
  );
  return { service, tokenUsageService, userAiKeys };
}

const baseRequest: LLMRequest = { prompt: "Hello" };

/** Resolves a rejected promise to its error, so the test can inspect it. */
const returnRejection = (error: UserAiKeyRejectedException) => error;

/**
 * Builds a fake `claude -p` child process. Emitting is driven by the service
 * calling `stdin.end(prompt)`: the fake then replays the configured stdout/
 * stderr and fires `close` with the configured exit code/signal — mirroring
 * how the real CLI reads the whole prompt from stdin before answering.
 */
function makeFakeCliChild(options: {
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  signal?: NodeJS.Signals | null;
}) {
  const child = new EventEmitter() as EventEmitter & {
    stdout: EventEmitter;
    stderr: EventEmitter;
    stdin: { on: jest.Mock; end: jest.Mock };
  };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = {
    on: jest.fn(),
    end: jest.fn(() => {
      if (options.stdout) {
        child.stdout.emit("data", Buffer.from(options.stdout));
      }
      if (options.stderr) {
        child.stderr.emit("data", Buffer.from(options.stderr));
      }
      child.emit("close", options.exitCode ?? 0, options.signal ?? null);
    }),
  };
  return child;
}

/** Availability probe result meaning "claude --version exited 0". */
const cliAvailableProbe = { status: 0 };

describe("LLMCoreService", () => {
  beforeAll(() => {
    // Make retry backoff instantaneous so the suite stays fast.
    jest.spyOn(global, "setTimeout").mockImplementation(((fn: () => void) => {
      fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout);
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    mockGeminiGenerateContent.mockReset();
    mockOpenAIChatCreate.mockReset();
    mockOpenAIResponsesCreate.mockReset();
    mockAnthropicMessagesCreate.mockReset();
    mockOpenAIKeyUsed.mockReset();
    mockAnthropicKeyUsed.mockReset();
    mockBedrockSend.mockReset();
    bedrockConverseCommand.mockClear();
    mockSpawn.mockReset();
    // Default: the claude binary is NOT installed (ENOENT), matching CI.
    mockSpawnSync
      .mockReset()
      .mockReturnValue({ status: null, error: new Error("spawnSync ENOENT") });
  });

  describe("Gemini provider", () => {
    it("maps Gemini usageMetadata to token-usage tracking fields", async () => {
      mockGeminiGenerateContent.mockResolvedValue({
        text: "gemini-result",
        usageMetadata: {
          promptTokenCount: 30,
          candidatesTokenCount: 7,
          totalTokenCount: 37,
        },
      });
      const { service, tokenUsageService } = makeService();

      const out = await service.generateText(baseRequest, LLMProvider.GEMINI);

      expect(out).toBe("gemini-result");
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: LLMProvider.GEMINI,
          promptTokens: 30,
          completionTokens: 7,
          totalTokens: 37,
        }),
      );
    });

    it("requests JSON output by setting responseMimeType when jsonMode is true", async () => {
      mockGeminiGenerateContent.mockResolvedValue({
        text: "{}",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", jsonMode: true },
        LLMProvider.GEMINI,
      );

      expect(mockGeminiGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({
            responseMimeType: "application/json",
          }),
        }),
      );
    });

    it("passes systemPrompt as systemInstruction and keeps it out of the user message", async () => {
      mockGeminiGenerateContent.mockResolvedValue({
        text: "ok",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "BODY", systemPrompt: "STATIC RULES" },
        LLMProvider.GEMINI,
      );

      // Static block becomes a cacheable systemInstruction in the config...
      expect(mockGeminiGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: expect.any(String),
          config: expect.objectContaining({
            systemInstruction: "STATIC RULES",
          }),
          // ...and the user message is ONLY the dynamic body (no concatenation).
          contents: [{ role: "user", parts: [{ text: "BODY" }] }],
        }),
      );
    });

    it("omits systemInstruction when there is no system prompt", async () => {
      mockGeminiGenerateContent.mockResolvedValue({
        text: "ok",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      await service.generateText({ prompt: "p" }, LLMProvider.GEMINI);

      const call = mockGeminiGenerateContent.mock.calls[0][0];
      expect(call.config).not.toHaveProperty("systemInstruction");
      expect(call.contents).toEqual([{ role: "user", parts: [{ text: "p" }] }]);
    });
  });

  describe("Bedrock provider (Amazon Nova)", () => {
    it("returns Converse text and maps usage to token tracking with the Nova model", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "nova-result" }] } },
        usage: { inputTokens: 40, outputTokens: 8, totalTokens: 48 },
      });
      const { service, tokenUsageService } = makeService();

      const out = await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(out).toBe("nova-result");
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: LLMProvider.BEDROCK,
          model: "amazon.nova-micro-v1:0",
          promptTokens: 40,
          completionTokens: 8,
          totalTokens: 48,
        }),
      );
    });

    it("clamps maxTokens to Nova's output ceiling", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "ok" }] } },
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", maxTokens: 100000 },
        LLMProvider.BEDROCK,
      );

      const input = bedrockConverseCommand.mock.calls.at(-1)?.[0];
      expect(input.modelId).toBe("amazon.nova-micro-v1:0");
      expect(input.inferenceConfig.maxTokens).toBeLessThanOrEqual(5000);
    });

    it("sends only a text system block when the request does not opt into caching", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "ok" }] } },
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", systemPrompt: "static rules" },
        LLMProvider.BEDROCK,
      );

      const input = bedrockConverseCommand.mock.calls.at(-1)?.[0];
      expect(input.system).toEqual([{ text: "static rules" }]);
    });

    it("appends a cachePoint after the system prompt when cacheStaticPrefix is set and logs cached tokens as prompt tokens", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "ok" }] } },
        usage: {
          inputTokens: 20,
          outputTokens: 6,
          totalTokens: 6395,
          cacheReadInputTokens: 6369,
          cacheWriteInputTokens: 0,
        },
      });
      const { service, tokenUsageService } = makeService();

      await service.generateText(
        { prompt: "p", systemPrompt: "static rules", cacheStaticPrefix: true },
        LLMProvider.BEDROCK,
      );

      const input = bedrockConverseCommand.mock.calls.at(-1)?.[0];
      expect(input.system).toEqual([
        { text: "static rules" },
        { cachePoint: { type: "default" } },
      ]);
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          promptTokens: 6389,
          completionTokens: 6,
          totalTokens: 6395,
        }),
      );
    });

    it("never adds a cachePoint without a system prompt", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "ok" }] } },
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", cacheStaticPrefix: true },
        LLMProvider.BEDROCK,
      );

      const input = bedrockConverseCommand.mock.calls.at(-1)?.[0];
      expect(input.system).toBeUndefined();
    });

    it("drops the cachePoint for the rest of the process when the model rejects it, instead of falling back to Gemini", async () => {
      const rejection = Object.assign(
        new Error("The model does not support cachePoint blocks"),
        { name: "ValidationException" },
      );
      mockBedrockSend.mockRejectedValueOnce(rejection).mockResolvedValue({
        output: { message: { content: [{ text: "nova-uncached" }] } },
        usage: { inputTokens: 5, outputTokens: 1, totalTokens: 6 },
      });
      const { service } = makeService();
      const request: LLMRequest = {
        prompt: "p",
        systemPrompt: "static rules",
        cacheStaticPrefix: true,
      };

      const first = await service.generateText(request, LLMProvider.BEDROCK);
      await service.generateText(request, LLMProvider.BEDROCK);

      expect(first).toBe("nova-uncached");
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
      const systems = bedrockConverseCommand.mock.calls.map(
        ([input]) => input.system,
      );
      expect(systems[0]).toHaveLength(2);
      expect(systems[1]).toEqual([{ text: "static rules" }]);
      expect(systems[2]).toEqual([{ text: "static rules" }]);
    });

    it("falls back to Gemini when Bedrock fails", async () => {
      mockBedrockSend.mockRejectedValue(new Error("bedrock unavailable"));
      mockGeminiGenerateContent.mockResolvedValue({
        text: "gemini-fallback",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      const out = await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(out).toBe("gemini-fallback");
    });

    // Mirrors @aws-sdk/client-bedrock-runtime's ThrottlingException shape.
    function bedrockThrottlingError() {
      return Object.assign(
        new Error("Too many tokens, please wait before trying again."),
        {
          name: "ThrottlingException",
          $fault: "client",
          $metadata: { httpStatusCode: 429 },
        },
      );
    }

    it("waits out Bedrock throttling on the longer schedule instead of falling back to Gemini", async () => {
      mockBedrockSend
        .mockRejectedValueOnce(bedrockThrottlingError())
        .mockRejectedValueOnce(bedrockThrottlingError())
        .mockRejectedValueOnce(bedrockThrottlingError())
        .mockRejectedValueOnce(bedrockThrottlingError())
        .mockResolvedValue({
          output: { message: { content: [{ text: "nova-after-wait" }] } },
          usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        });
      const { service } = makeService();

      const out = await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(out).toBe("nova-after-wait");
      // The default 3-attempt schedule would have given up after the third
      // throttle and paid Gemini prices for the whole call.
      expect(mockBedrockSend).toHaveBeenCalledTimes(5);
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
    });

    it("still falls back to Gemini once the rate-limit schedule is exhausted", async () => {
      mockBedrockSend.mockRejectedValue(bedrockThrottlingError());
      mockGeminiGenerateContent.mockResolvedValue({
        text: "gemini-fallback",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      const out = await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(out).toBe("gemini-fallback");
      expect(mockBedrockSend).toHaveBeenCalledTimes(6);
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("keeps the short schedule for non-rate-limit Bedrock failures", async () => {
      mockBedrockSend.mockRejectedValue(new Error("bedrock unavailable"));
      mockGeminiGenerateContent.mockResolvedValue({
        text: "gemini-fallback",
        usageMetadata: undefined,
      });
      const { service } = makeService();

      await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(mockBedrockSend).toHaveBeenCalledTimes(3);
    });

    it("falls back to OpenAI when Bedrock fails and Gemini is not configured (OpenAI-only install)", async () => {
      mockBedrockSend.mockRejectedValue(new Error("bedrock unavailable"));
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "openai-fallback" } }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      });
      const { service } = makeService({
        OPENAI_API_KEY: "openai-key",
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.BEDROCK);

      expect(out).toBe("openai-fallback");
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
    });
  });

  describe("OpenAI provider", () => {
    it("uses the chat completions endpoint for non-reasoning models and maps usage", async () => {
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "openai-result" } }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      });
      const { service, tokenUsageService } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.OPENAI);

      expect(out).toBe("openai-result");
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(1);
      expect(mockOpenAIResponsesCreate).not.toHaveBeenCalled();
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: LLMProvider.OPENAI,
          promptTokens: 10,
          completionTokens: 5,
          totalTokens: 15,
        }),
      );
    });

    it("requests JSON output via response_format on the chat completions endpoint", async () => {
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "{}" } }],
        usage: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      await service.generateText(
        { prompt: "p", jsonMode: true },
        LLMProvider.OPENAI,
      );

      expect(mockOpenAIChatCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          response_format: { type: "json_object" },
        }),
      );
    });

    it("uses the Responses API for reasoning-capable models", async () => {
      mockOpenAIResponsesCreate.mockResolvedValue({
        output_text: "reasoning-result",
        usage: { input_tokens: 8, output_tokens: 4, total_tokens: 12 },
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-5.4-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.OPENAI);

      expect(out).toBe("reasoning-result");
      expect(mockOpenAIResponsesCreate).toHaveBeenCalledTimes(1);
      expect(mockOpenAIChatCreate).not.toHaveBeenCalled();
      expect(mockOpenAIResponsesCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          reasoning: expect.any(Object),
        }),
      );
    });
  });

  describe("Anthropic provider", () => {
    it("returns the first text block and sums input+output tokens for total usage", async () => {
      mockAnthropicMessagesCreate.mockResolvedValue({
        content: [{ type: "text", text: "anthropic-result" }],
        usage: { input_tokens: 20, output_tokens: 6 },
      });
      const { service, tokenUsageService } = makeService();

      const out = await service.generateText(
        baseRequest,
        LLMProvider.ANTHROPIC,
      );

      expect(out).toBe("anthropic-result");
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: LLMProvider.ANTHROPIC,
          promptTokens: 20,
          completionTokens: 6,
          totalTokens: 26,
        }),
      );
    });

    it("appends a JSON directive to the system prompt when jsonMode is set and it is missing", async () => {
      mockAnthropicMessagesCreate.mockResolvedValue({
        content: [{ type: "text", text: "{}" }],
        usage: { input_tokens: 1, output_tokens: 1 },
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", systemPrompt: "Base instructions", jsonMode: true },
        LLMProvider.ANTHROPIC,
      );

      expect(mockAnthropicMessagesCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining("Base instructions"),
        }),
      );
      expect(mockAnthropicMessagesCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: expect.stringContaining("Respond with valid JSON only"),
        }),
      );
    });

    it("does not duplicate the JSON directive when the system prompt already mentions JSON", async () => {
      mockAnthropicMessagesCreate.mockResolvedValue({
        content: [{ type: "text", text: "{}" }],
        usage: { input_tokens: 1, output_tokens: 1 },
      });
      const { service } = makeService();

      await service.generateText(
        { prompt: "p", systemPrompt: "Return a JSON object.", jsonMode: true },
        LLMProvider.ANTHROPIC,
      );

      expect(mockAnthropicMessagesCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          system: "Return a JSON object.",
        }),
      );
    });

    it("surfaces a refused system key without a 401 (which would log the user out) and without retrying", async () => {
      const authError = Object.assign(new Error("unauthorized"), {
        status: 401,
      });
      mockAnthropicMessagesCreate.mockRejectedValue(authError);
      const { service } = makeService();

      const failure = service.generateText(baseRequest, LLMProvider.ANTHROPIC);
      await expect(failure).rejects.toBe(authError);
      await expect(failure).rejects.not.toBeInstanceOf(UnauthorizedException);

      // 401 is permanent — retrying can never fix it, so the upstream call
      // fires exactly once before bubbling up.
      expect(mockAnthropicMessagesCreate).toHaveBeenCalledTimes(1);
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
      expect(mockOpenAIChatCreate).not.toHaveBeenCalled();
    });
  });

  describe("provider fallback", () => {
    it("falls back from Gemini to OpenAI when Gemini fails", async () => {
      mockGeminiGenerateContent.mockRejectedValue(new Error("gemini-down"));
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.GEMINI);

      expect(out).toBe("from-openai");
      // 3 Gemini retries then a single successful OpenAI call.
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(3);
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(1);
    });

    it("falls back from OpenAI to Gemini when OpenAI fails", async () => {
      mockOpenAIChatCreate.mockRejectedValue(new Error("openai-down"));
      mockGeminiGenerateContent.mockResolvedValue({
        text: "from-gemini",
        usageMetadata: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.OPENAI);

      expect(out).toBe("from-gemini");
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(3);
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
    });
  });

  describe("Gemini billing 429 handling", () => {
    // Mirrors @google/genai's ApiError: numeric `status` plus a message that
    // embeds the API error body (the billing text is inside the JSON payload).
    function billingError() {
      return Object.assign(
        new Error(
          'got status: RESOURCE_EXHAUSTED. {"error":{"code":429,"message":"Your prepayment credits are depleted. Please go to AI Studio to manage your project and billing.","status":"RESOURCE_EXHAUSTED"}}',
        ),
        { status: 429 },
      );
    }

    it("skips retries on a Gemini billing 429 and falls back to OpenAI immediately", async () => {
      mockGeminiGenerateContent.mockRejectedValue(billingError());
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(baseRequest, LLMProvider.GEMINI);

      expect(out).toBe("from-openai");
      // No retry storm: one Gemini call, one OpenAI fallback. Previously this
      // would have been 3 Gemini calls before falling back.
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(1);
    });

    it("opens the circuit breaker after a billing 429 so subsequent calls skip Gemini entirely", async () => {
      mockGeminiGenerateContent.mockRejectedValueOnce(billingError());
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const warnSpy = jest
        .spyOn(Logger.prototype, "warn")
        .mockImplementation(() => undefined);
      const errorSpy = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      await service.generateText(baseRequest, LLMProvider.GEMINI);
      await service.generateText(baseRequest, LLMProvider.GEMINI);
      await service.generateText(baseRequest, LLMProvider.GEMINI);

      // First call hits Gemini once (billing 429), the next two short-circuit
      // before ever touching the SDK — all three resolve via OpenAI.
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(3);

      // Only one "opening circuit" WARN across all three calls — concurrent
      // callers must not each log the trip event.
      const openingWarns = warnSpy.mock.calls.filter(([msg]) =>
        typeof msg === "string" ? msg.includes("opening circuit") : false,
      );
      expect(openingWarns).toHaveLength(1);

      // Bypass calls (after the trip) must NOT emit ERROR logs — the whole
      // point of bypassing instead of throwing is to keep logs clean during
      // a billing outage. The first call's outer "Error generating text with
      // gemini" log is expected; calls 2 and 3 must not add to it.
      const geminiErrorLogs = errorSpy.mock.calls.filter(([msg]) =>
        typeof msg === "string"
          ? msg.includes("Error generating text with gemini")
          : false,
      );
      expect(geminiErrorLogs).toHaveLength(1);

      warnSpy.mockRestore();
      errorSpy.mockRestore();
    });

    it("closes the circuit breaker after the cooldown window elapses", async () => {
      const FIVE_MINUTES_MS = 5 * 60 * 1000;
      const t0 = 1_000_000_000;
      const dateSpy = jest.spyOn(Date, "now").mockReturnValue(t0);
      mockGeminiGenerateContent
        .mockRejectedValueOnce(billingError())
        .mockResolvedValueOnce({
          text: "from-gemini-again",
          usageMetadata: undefined,
        });
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      // First call trips the breaker at t0; fallback to OpenAI.
      await service.generateText(baseRequest, LLMProvider.GEMINI);
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);

      // Advance past the cooldown window; Gemini should be tried again.
      dateSpy.mockReturnValue(t0 + FIVE_MINUTES_MS + 1);
      const out = await service.generateText(baseRequest, LLMProvider.GEMINI);

      expect(out).toBe("from-gemini-again");
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(2);

      dateSpy.mockRestore();
    });
  });

  describe("Claude CLI provider", () => {
    it("returns the CLI result and logs usage with summed prompt tokens", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      const envelope = JSON.stringify({
        type: "result",
        is_error: false,
        result: "cli-result",
        duration_ms: 1234,
        usage: {
          input_tokens: 100,
          output_tokens: 20,
          cache_creation_input_tokens: 30,
          cache_read_input_tokens: 70,
        },
      });
      const child = makeFakeCliChild({ stdout: envelope });
      mockSpawn.mockReturnValue(child);
      const { service, tokenUsageService } = makeService();

      const out = await service.generateText(
        baseRequest,
        LLMProvider.CLAUDE_CLI,
      );

      expect(out).toBe("cli-result");
      expect(tokenUsageService.logUsage).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: LLMProvider.CLAUDE_CLI,
          model: "sonnet",
          // promptTokens = input + cache_creation + cache_read
          promptTokens: 200,
          completionTokens: 20,
          totalTokens: 220,
        }),
      );
      // Non-interactive JSON call with tools disabled; the prompt travels via
      // stdin (never argv, which would hit ARG_MAX on large emails).
      const [cmd, args] = mockSpawn.mock.calls[0] as [string, string[]];
      expect(cmd).toBe("claude");
      expect(args).toEqual(
        expect.arrayContaining([
          "-p",
          "--output-format",
          "json",
          "--model",
          "sonnet",
          "--tools",
          "",
          "--no-session-persistence",
        ]),
      );
      expect(args).not.toContain("Hello");
      expect(child.stdin.end).toHaveBeenCalledWith("Hello");
    });

    it("appends the JSON directive to --system-prompt and strips markdown fences in jsonMode", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      const envelope = JSON.stringify({
        is_error: false,
        result: '```json\n{"a": 1}\n```',
      });
      mockSpawn.mockReturnValue(makeFakeCliChild({ stdout: envelope }));
      const { service } = makeService();

      const out = await service.generateText(
        { prompt: "p", systemPrompt: "Base instructions", jsonMode: true },
        LLMProvider.CLAUDE_CLI,
      );

      expect(out).toBe('{"a": 1}');
      const [, args] = mockSpawn.mock.calls[0] as [string, string[]];
      const systemPrompt = args[args.indexOf("--system-prompt") + 1];
      expect(systemPrompt).toContain("Base instructions");
      expect(systemPrompt).toContain("Respond with valid JSON only");
    });

    it("falls back to OpenAI when the CLI reports is_error", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      const envelope = JSON.stringify({
        is_error: true,
        result: "usage limit reached",
      });
      mockSpawn.mockImplementation(() =>
        makeFakeCliChild({ stdout: envelope }),
      );
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      const out = await service.generateText(
        baseRequest,
        LLMProvider.CLAUDE_CLI,
      );

      expect(out).toBe("from-openai");
      // 3 CLI retries then a single successful OpenAI call.
      expect(mockSpawn).toHaveBeenCalledTimes(3);
      expect(mockOpenAIChatCreate).toHaveBeenCalledTimes(1);
    });

    it("throws on a non-zero exit code including the stderr snippet", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      mockSpawn.mockImplementation(() =>
        makeFakeCliChild({ exitCode: 1, stderr: "boom from cli" }),
      );
      const { service } = makeService({});

      await expect(
        service.generateText(baseRequest, LLMProvider.CLAUDE_CLI),
      ).rejects.toThrow(/exited with code 1.*boom from cli/);
    });

    it("rejects when the child is killed by the spawn timeout", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      mockSpawn.mockImplementation(() =>
        makeFakeCliChild({ exitCode: null, signal: "SIGKILL" }),
      );
      const { service } = makeService({});

      await expect(
        service.generateText(baseRequest, LLMProvider.CLAUDE_CLI),
      ).rejects.toThrow(/killed with SIGKILL/);

      // The kill itself is enforced by Node via spawn's timeout option.
      expect(mockSpawn).toHaveBeenCalledWith(
        "claude",
        expect.any(Array),
        expect.objectContaining({
          timeout: 180_000,
          killSignal: "SIGKILL",
        }),
      );
    });

    it("throws without spawning a generation when the binary is unavailable", async () => {
      // beforeEach default: probe fails (ENOENT).
      const { service } = makeService({});

      await expect(
        service.generateText(baseRequest, LLMProvider.CLAUDE_CLI),
      ).rejects.toThrow(/Claude CLI not available/);
      expect(mockSpawn).not.toHaveBeenCalled();
    });

    it("honours CLAUDE_CLI_PATH and CLAUDE_CLI_MODEL overrides", async () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      const envelope = JSON.stringify({ is_error: false, result: "ok" });
      mockSpawn.mockReturnValue(makeFakeCliChild({ stdout: envelope }));
      const { service } = makeService({
        CLAUDE_CLI_PATH: "/opt/bin/claude",
        CLAUDE_CLI_MODEL: "haiku",
      });

      await service.generateText(baseRequest, LLMProvider.CLAUDE_CLI);

      expect(mockSpawnSync).toHaveBeenCalledWith(
        "/opt/bin/claude",
        ["--version"],
        expect.any(Object),
      );
      const [cmd, args] = mockSpawn.mock.calls[0] as [string, string[]];
      expect(cmd).toBe("/opt/bin/claude");
      expect(args).toEqual(expect.arrayContaining(["--model", "haiku"]));
    });
  });

  describe("Jev decisions", () => {
    const decisionRequest: LLMRequest = {
      prompt: "CONDITION: invoice\nBODY: Please pay invoice 104.",
      jsonMode: true,
      jevDecision: { kind: JEV_DECISION_KINDS.WORKFLOW_CONDITION, input: {} },
    };
    const respondFromJev = (noul: number) =>
      jest.spyOn(global, "fetch").mockResolvedValue(
        new Response(
          JSON.stringify({
            model: JEV.DEFAULT_MODEL,
            answers: { matches: { type: "noul", noul } },
            usage: { input_tokens: 10, output_tokens: 1 },
          }),
        ),
      );
    afterEach(() => jest.mocked(global.fetch).mockRestore?.());

    it("answers from Jev without calling the provider when Jev is confident", async () => {
      respondFromJev(0.99);
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      const out = await service.generateText(
        decisionRequest,
        LLMProvider.GEMINI,
      );

      expect(out).toBe('{"matches":true}');
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
    });

    it("runs the provider unchanged when Jev is unsure", async () => {
      respondFromJev(0.55);
      mockGeminiGenerateContent.mockResolvedValue({
        text: '{"matches":false}',
        usageMetadata: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      const out = await service.generateText(
        decisionRequest,
        LLMProvider.GEMINI,
      );

      expect(out).toBe('{"matches":false}');
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("reports Jev as the provider when Jev answers", async () => {
      respondFromJev(0.99);
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      await service.generateText(
        { ...decisionRequest, onProviderResolved },
        LLMProvider.GEMINI,
      );

      expect(onProviderResolved).toHaveBeenCalledWith(JEV_DECISION_PROVIDER);
    });

    it("reports the LLM provider when Jev is unsure and the provider answers", async () => {
      respondFromJev(0.55);
      mockGeminiGenerateContent.mockResolvedValue({
        text: '{"matches":false}',
        usageMetadata: undefined,
      });
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      await service.generateText(
        { ...decisionRequest, onProviderResolved },
        LLMProvider.GEMINI,
      );

      expect(onProviderResolved).toHaveBeenCalledTimes(1);
      expect(onProviderResolved).toHaveBeenCalledWith(LLMProvider.GEMINI);
    });

    describe("[JEV-ROUTE] line", () => {
      const routeLines = (logSpy: jest.SpyInstance) =>
        logSpy.mock.calls
          .map(([line]) => String(line))
          .filter((line) => line.startsWith("[JEV-ROUTE]"));

      it("names Jev, its latency and cost when Jev answers", async () => {
        respondFromJev(0.99);
        const logSpy = jest.spyOn(Logger.prototype, "log");
        const { service } = makeService({
          ...allKeysConfig,
          [JEV.API_KEY_ENV]: "jev-key",
        });

        await service.generateText(
          { ...decisionRequest, operation: LLM_OP_EVALUATE_WORKFLOW_CONDITION },
          LLMProvider.GEMINI,
        );

        expect(routeLines(logSpy)).toEqual([
          expect.stringMatching(
            /^\[JEV-ROUTE\] decision=evaluate-workflow-condition operation=evaluate_workflow_condition answered_by=jev jev=accepted jev_ms=\d+ jev_cost_usd=0\.000000 fallback_ms=none$/,
          ),
        ]);
        logSpy.mockRestore();
      });

      it("names the fallback provider and times it when Jev is unsure", async () => {
        respondFromJev(0.55);
        mockGeminiGenerateContent.mockResolvedValue({
          text: '{"matches":false}',
          usageMetadata: undefined,
        });
        const logSpy = jest.spyOn(Logger.prototype, "log");
        const { service } = makeService({
          ...allKeysConfig,
          [JEV.API_KEY_ENV]: "jev-key",
        });

        await service.generateText(decisionRequest, LLMProvider.GEMINI);

        expect(routeLines(logSpy)).toEqual([
          expect.stringMatching(
            /answered_by=gemini jev=below_threshold jev_ms=\d+ jev_cost_usd=\d\.\d{6} fallback_ms=\d+$/,
          ),
        ]);
        logSpy.mockRestore();
      });

      it("skips Jev when the kill switch is off and still logs the route", async () => {
        const fetchSpy = jest.spyOn(global, "fetch");
        mockGeminiGenerateContent.mockResolvedValue({
          text: '{"matches":false}',
          usageMetadata: undefined,
        });
        const logSpy = jest.spyOn(Logger.prototype, "log");
        const { service } = makeService({
          ...allKeysConfig,
          [JEV.API_KEY_ENV]: "jev-key",
          [JEV_DECISIONS.ENABLED_ENV]: ENV_BOOLEAN_STRING.FALSE,
        });

        const out = await service.generateText(
          decisionRequest,
          LLMProvider.GEMINI,
        );

        expect(out).toBe('{"matches":false}');
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(routeLines(logSpy)).toEqual([
          expect.stringMatching(
            /answered_by=gemini jev=skipped jev_ms=none jev_cost_usd=none fallback_ms=\d+$/,
          ),
        ]);
        logSpy.mockRestore();
      });

      it("logs no route line for requests without a Jev decision", async () => {
        mockGeminiGenerateContent.mockResolvedValue({
          text: "plain",
          usageMetadata: undefined,
        });
        const logSpy = jest.spyOn(Logger.prototype, "log");
        const { service } = makeService({
          ...allKeysConfig,
          [JEV.API_KEY_ENV]: "jev-key",
        });

        await service.generateText({ prompt: "hi" }, LLMProvider.GEMINI);

        expect(routeLines(logSpy)).toEqual([]);
        logSpy.mockRestore();
      });
    });
  });

  describe("Jev priority scores with provider reporting", () => {
    // The request PriorityAnalysisService sends: Jev first, then the prompt.
    const priorityRequest = (onProviderResolved: jest.Mock): LLMRequest => ({
      prompt: "Score this email.",
      jsonMode: true,
      operation: "analyze_priority",
      jevDecision: {
        kind: JEV_DECISION_KINDS.PRIORITY_SCORES,
        input: { assignedCategoryName: "Investors", hasGoals: false },
      },
      onProviderResolved,
    });
    const respondWithPriorityScores = (urgencyConfidence: number) =>
      jest.spyOn(global, "fetch").mockResolvedValue(
        new Response(
          JSON.stringify({
            model: JEV.DEFAULT_MODEL,
            answers: {
              newsletter: { type: "noul", noul: 0.01 },
              urgencyScore: {
                type: "score",
                score: 2,
                confidence: urgencyConfidence,
                // One probability per urgency level, keyed by level index.
                probabilities: Object.fromEntries(
                  JEV_PRIORITY_LEVELS.URGENCY.map((_, index) => [
                    String(index),
                    index === 2 ? urgencyConfidence : 0,
                  ]),
                ),
              },
            },
            usage: { input_tokens: 10, output_tokens: 2 },
          }),
        ),
      );
    let auditSampleRate: jest.SpyInstance;
    beforeEach(() => {
      auditSampleRate = jest
        .spyOn(JEV_ACCEPTED_AUDIT, "sampleRate")
        .mockReturnValue(0);
    });
    afterEach(() => {
      auditSampleRate.mockRestore();
      jest.mocked(global.fetch).mockRestore?.();
    });

    it("audits a sampled accepted answer in the background without changing it", async () => {
      auditSampleRate.mockReturnValue(1);
      respondWithPriorityScores(0.95);
      mockGeminiGenerateContent.mockResolvedValue({
        text: '{"result":{"urgencyScore":90,"goalAlignmentScore":0}}',
        usageMetadata: undefined,
      });
      const logSpy = jest.spyOn(Logger.prototype, "log");
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      const out = await service.generateText(
        priorityRequest(onProviderResolved),
        LLMProvider.GEMINI,
      );
      await new Promise(process.nextTick);
      await new Promise(setImmediate);

      expect(JSON.parse(out).result.urgencyScore).toBe(50);
      expect(onProviderResolved).toHaveBeenCalledTimes(1);
      expect(onProviderResolved).toHaveBeenCalledWith(JEV_DECISION_PROVIDER);
      expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(1);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringMatching(
          /^\[JEV-DECISION-SHADOW\] decision=prioritise-email-prompts .* fallback_provider=gemini agreed=false urgency_agreed=false jev_urgency=50 fallback_urgency=90 .* outcome=accepted$/,
        ),
      );
      logSpy.mockRestore();
    });

    it("records TypeSafe AI (Jev) when Jev scores the priority", async () => {
      respondWithPriorityScores(0.95);
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      const out = await service.generateText(
        priorityRequest(onProviderResolved),
        LLMProvider.GEMINI,
      );

      expect(JSON.parse(out).result.categoryName).toBe("Investors");
      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
      expect(onProviderResolved).toHaveBeenCalledTimes(1);
      expect(onProviderResolved).toHaveBeenCalledWith(JEV_DECISION_PROVIDER);
    });

    it("scores on Nova, not Gemini, when Jev fails and logs why", async () => {
      jest
        .spyOn(global, "fetch")
        .mockResolvedValue(new Response("{}", { status: 503 }));
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: '{"result":{}}' }] } },
        usage: { inputTokens: 40, outputTokens: 8, totalTokens: 48 },
      });
      const warnSpy = jest.spyOn(Logger.prototype, "warn");
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      await service.generateText(
        priorityRequest(onProviderResolved),
        LLMProvider.GEMINI,
      );

      expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
      expect(onProviderResolved).toHaveBeenCalledWith(LLMProvider.BEDROCK);
      expect(warnSpy).toHaveBeenCalledWith(
        "Jev prioritise-email-prompts decision unavailable (http_503); using the LLM fallback",
      );
      warnSpy.mockRestore();
    });

    it("records the LLM when Jev is unsure and the prompt scores the priority", async () => {
      respondWithPriorityScores(0.4);
      mockGeminiGenerateContent.mockResolvedValue({
        text: '{"result":{"urgencyScore":40}}',
        usageMetadata: undefined,
      });
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      await service.generateText(
        priorityRequest(onProviderResolved),
        LLMProvider.GEMINI,
      );

      expect(onProviderResolved).toHaveBeenCalledTimes(1);
      expect(onProviderResolved).toHaveBeenCalledWith(LLMProvider.GEMINI);
    });

    it("returns the prompt's answer unchanged and shadow-logs it against Jev's", async () => {
      respondWithPriorityScores(0.4);
      const geminiText =
        '{"result":{"urgencyScore":40,"goalAlignmentScore":0}}';
      mockGeminiGenerateContent.mockResolvedValue({
        text: geminiText,
        usageMetadata: undefined,
      });
      const logSpy = jest.spyOn(Logger.prototype, "log");
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      const out = await service.generateText(
        priorityRequest(jest.fn()),
        LLMProvider.GEMINI,
      );

      expect(out).toBe(geminiText);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringMatching(
          /^\[JEV-DECISION-SHADOW\] decision=prioritise-email-prompts confidence=0\.40 min_key=urgencyScore fallback_provider=gemini agreed=true urgency_agreed=true jev_urgency=50 fallback_urgency=40 /,
        ),
      );
      logSpy.mockRestore();
    });

    it("still returns the prompt's answer when it cannot be compared", async () => {
      respondWithPriorityScores(0.4);
      mockGeminiGenerateContent.mockResolvedValue({
        text: "not json",
        usageMetadata: undefined,
      });
      const { service } = makeService({
        ...allKeysConfig,
        [JEV.API_KEY_ENV]: "jev-key",
      });

      await expect(
        service.generateText(priorityRequest(jest.fn()), LLMProvider.GEMINI),
      ).resolves.toBe("not json");
    });
  });

  describe("provider reporting (onProviderResolved)", () => {
    it("reports Bedrock when Bedrock answers", async () => {
      mockBedrockSend.mockResolvedValue({
        output: { message: { content: [{ text: "nova" }] } },
      });
      const onProviderResolved = jest.fn();
      const { service } = makeService();

      await service.generateText(
        { ...baseRequest, onProviderResolved },
        LLMProvider.BEDROCK,
      );

      expect(onProviderResolved).toHaveBeenCalledWith(LLMProvider.BEDROCK);
    });

    it("reports the fallback provider, not the requested one, after a failure", async () => {
      mockGeminiGenerateContent.mockRejectedValue(new Error("gemini-down"));
      mockOpenAIChatCreate.mockResolvedValue({
        choices: [{ message: { content: "from-openai" } }],
        usage: undefined,
      });
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      await service.generateText(
        { ...baseRequest, onProviderResolved },
        LLMProvider.GEMINI,
      );

      expect(onProviderResolved).toHaveBeenCalledTimes(1);
      expect(onProviderResolved).toHaveBeenCalledWith(LLMProvider.OPENAI);
    });

    it("does not report a provider when every provider fails", async () => {
      mockGeminiGenerateContent.mockRejectedValue(new Error("gemini-down"));
      mockOpenAIChatCreate.mockRejectedValue(new Error("openai-down"));
      const onProviderResolved = jest.fn();
      const { service } = makeService({
        ...allKeysConfig,
        OPENAI_MODEL: "gpt-4o-mini",
      });

      await expect(
        service.generateText(
          { ...baseRequest, onProviderResolved },
          LLMProvider.GEMINI,
        ),
      ).rejects.toThrow();
      expect(onProviderResolved).not.toHaveBeenCalled();
    });
  });

  describe("getAvailableProviders", () => {
    it("includes only providers whose API key was configured", () => {
      const { service } = makeService({
        GEMINI_API_KEY: "g",
        OPENAI_API_KEY: "o",
        // ANTHROPIC_API_KEY intentionally omitted
      });
      expect(service.getAvailableProviders()).toEqual([
        LLMProvider.GEMINI,
        LLMProvider.OPENAI,
      ]);
    });

    it("includes claude-cli when the CLI binary probe succeeds", () => {
      mockSpawnSync.mockReturnValue(cliAvailableProbe);
      const { service } = makeService({ GEMINI_API_KEY: "g" });
      expect(service.getAvailableProviders()).toEqual([
        LLMProvider.GEMINI,
        LLMProvider.CLAUDE_CLI,
      ]);
    });
  });

  /**
   * "Use your own AI account": every AI entry point on LLMCoreService must run
   * on the user's own keys once they saved a generative (OpenAI/Anthropic)
   * key, and never fall back to BearlyMail's.
   */
  describe("own AI account routing", () => {
    const USER_ID = "user-own-ai";
    const USER_OPENAI_KEY = "sk-user-openai";
    const USER_ANTHROPIC_KEY = "sk-ant-user";
    const USER_JEV_KEY = "user-typesafe-key";
    const SYSTEM_JEV_KEY = "system-typesafe-key";
    // A non-reasoning model keeps OpenAI on the chat completions mock.
    const ownAccountConfig = { ...allKeysConfig, OPENAI_MODEL: "gpt-4o-mini" };
    const configWithJev = {
      ...ownAccountConfig,
      [JEV.API_KEY_ENV]: SYSTEM_JEV_KEY,
    };
    const openAiAnswer = (content: string) => ({
      choices: [{ message: { content } }],
      usage: undefined,
    });
    const anthropicAnswer = (text: string) => ({
      content: [{ type: "text", text }],
      usage: undefined,
    });
    const authError = () =>
      Object.assign(new Error("invalid x-api-key"), { status: 401 });
    const decisionRequest: LLMRequest = {
      prompt: "CONDITION: invoice\nBODY: Please pay invoice 104.",
      jsonMode: true,
      jevDecision: { kind: JEV_DECISION_KINDS.WORKFLOW_CONDITION, input: {} },
    };
    const jevAuthorization = (fetchMock: jest.SpyInstance) =>
      (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<
        string,
        string
      >;
    const categoriseParams: CategoriseFromSummaryParams = {
      subject: "QA done",
      summary: "The fix passed QA",
      userId: USER_ID,
      categories: [{ name: "QA passed", description: "Verified fixes" }],
    };

    afterEach(() => jest.mocked(global.fetch).mockRestore?.());

    describe("generateText (summaries, categorisation, prioritisation, drafts, workers and the prioritisation Lambda)", () => {
      it("runs a requested OpenAI call on the user's OpenAI key, keeping the requested model", async () => {
        mockOpenAIChatCreate.mockResolvedValue(openAiAnswer("ok"));
        const { service } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
        });

        await service.generateText(
          { prompt: "p", model: "gpt-4o-mini" },
          LLMProvider.OPENAI,
          USER_ID,
        );

        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith(USER_OPENAI_KEY);
        expect(mockOpenAIChatCreate).toHaveBeenCalledWith(
          expect.objectContaining({ model: "gpt-4o-mini" }),
        );
      });

      it("moves a Gemini call onto the user's OpenAI key with OpenAI's default model", async () => {
        mockOpenAIChatCreate.mockResolvedValue(openAiAnswer("ok"));
        const { service } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
        });

        const out = await service.generateText(
          { prompt: "p", model: "gemini-3.1-flash-lite", userId: USER_ID },
          LLMProvider.GEMINI,
        );

        expect(out).toBe("ok");
        expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith(USER_OPENAI_KEY);
        expect(mockOpenAIChatCreate).toHaveBeenCalledWith(
          expect.objectContaining({ model: "gpt-4o-mini" }),
        );
      });

      it("moves the default-provider call (no provider named) onto the user's key", async () => {
        mockAnthropicMessagesCreate.mockResolvedValue(anthropicAnswer("ok"));
        const { service } = makeService(ownAccountConfig, {
          anthropic: USER_ANTHROPIC_KEY,
        });

        await service.generateText({ prompt: "p" }, undefined, USER_ID);

        expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
        expect(mockAnthropicKeyUsed).toHaveBeenCalledWith(USER_ANTHROPIC_KEY);
      });

      it("moves a Bedrock (priority scoring) call onto the user's Anthropic key", async () => {
        mockAnthropicMessagesCreate.mockResolvedValue(anthropicAnswer("ok"));
        const { service } = makeService(ownAccountConfig, {
          anthropic: USER_ANTHROPIC_KEY,
        });

        const out = await service.generateText(
          { prompt: "p", model: "amazon.nova-micro-v1:0" },
          LLMProvider.BEDROCK,
          USER_ID,
        );

        expect(out).toBe("ok");
        expect(mockBedrockSend).not.toHaveBeenCalled();
        expect(mockAnthropicKeyUsed).toHaveBeenCalledWith(USER_ANTHROPIC_KEY);
        expect(mockAnthropicMessagesCreate).toHaveBeenCalledWith(
          expect.objectContaining({ model: "claude-sonnet-4-6" }),
        );
      });

      it("falls back only to the user's other key when one of their providers fails", async () => {
        mockOpenAIChatCreate.mockRejectedValue(
          Object.assign(new Error("bad request"), { status: 400 }),
        );
        mockAnthropicMessagesCreate.mockResolvedValue(anthropicAnswer("ok"));
        const { service } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
          anthropic: USER_ANTHROPIC_KEY,
        });

        const out = await service.generateText(
          baseRequest,
          LLMProvider.OPENAI,
          USER_ID,
        );

        expect(out).toBe("ok");
        expect(mockOpenAIKeyUsed).not.toHaveBeenCalledWith("openai-key");
        expect(mockAnthropicKeyUsed).toHaveBeenCalledWith(USER_ANTHROPIC_KEY);
        expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
      });

      it("surfaces a refused user key as a 424, records it, and never falls back to BearlyMail's keys", async () => {
        mockOpenAIChatCreate.mockRejectedValue(authError());
        const { service, userAiKeys } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
        });

        const failure = service.generateText(
          baseRequest,
          LLMProvider.GEMINI,
          USER_ID,
        );

        await expect(failure).rejects.toBeInstanceOf(
          UserAiKeyRejectedException,
        );
        const rejection = await failure.catch(returnRejection);
        expect(rejection.getStatus()).toBe(HttpStatus.FAILED_DEPENDENCY);
        expect(rejection.getResponse()).toEqual(
          expect.objectContaining({
            code: USER_AI_KEY_REJECTED_CODE,
            provider: USER_AI_PROVIDERS.OPENAI,
          }),
        );
        expect(userAiKeys.markRejected).toHaveBeenCalledWith(
          USER_ID,
          USER_AI_PROVIDERS.OPENAI,
        );
        expect(mockOpenAIKeyUsed).not.toHaveBeenCalledWith("openai-key");
        expect(mockGeminiGenerateContent).not.toHaveBeenCalled();
        expect(mockAnthropicMessagesCreate).not.toHaveBeenCalled();
      });

      it("keeps generation on BearlyMail's providers for a user with only a TypeSafe key", async () => {
        mockGeminiGenerateContent.mockResolvedValue({
          text: "gemini",
          usageMetadata: undefined,
        });
        const { service } = makeService(ownAccountConfig, {
          typesafe: USER_JEV_KEY,
        });

        const out = await service.generateText(
          baseRequest,
          LLMProvider.GEMINI,
          USER_ID,
        );

        expect(out).toBe("gemini");
      });

      it("uses BearlyMail's keys for a user without their own keys", async () => {
        mockOpenAIChatCreate.mockResolvedValue(openAiAnswer("ok"));
        const { service, userAiKeys } = makeService(ownAccountConfig);

        await service.generateText(baseRequest, LLMProvider.OPENAI, USER_ID);

        expect(userAiKeys.findKeys).toHaveBeenCalledWith(USER_ID);
        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith("openai-key");
      });
    });

    describe("Jev decisions (generateText)", () => {
      it("skips BearlyMail's TypeSafe key for a user on their own account without one", async () => {
        const fetchMock = jest.spyOn(global, "fetch");
        mockOpenAIChatCreate.mockResolvedValue(
          openAiAnswer('{"matches":false}'),
        );
        const { service } = makeService(configWithJev, {
          openai: USER_OPENAI_KEY,
        });

        const out = await service.generateText(
          decisionRequest,
          LLMProvider.GEMINI,
          USER_ID,
        );

        expect(out).toBe('{"matches":false}');
        expect(fetchMock).not.toHaveBeenCalled();
        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith(USER_OPENAI_KEY);
      });

      it("asks Jev with the user's own TypeSafe key", async () => {
        const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
          new Response(
            JSON.stringify({
              model: JEV.DEFAULT_MODEL,
              answers: { matches: { type: "noul", noul: 0.99 } },
              usage: { input_tokens: 10, output_tokens: 1 },
            }),
          ),
        );
        const { service } = makeService(configWithJev, {
          openai: USER_OPENAI_KEY,
          typesafe: USER_JEV_KEY,
        });

        const out = await service.generateText(
          decisionRequest,
          LLMProvider.GEMINI,
          USER_ID,
        );

        expect(out).toBe('{"matches":true}');
        expect(jevAuthorization(fetchMock).Authorization).toBe(
          `Bearer ${USER_JEV_KEY}`,
        );
      });

      it("records a refused TypeSafe key and answers with the user's LLM instead", async () => {
        jest
          .spyOn(global, "fetch")
          .mockResolvedValue(new Response("", { status: 401 }));
        mockOpenAIChatCreate.mockResolvedValue(
          openAiAnswer('{"matches":true}'),
        );
        const { service, userAiKeys } = makeService(configWithJev, {
          openai: USER_OPENAI_KEY,
          typesafe: USER_JEV_KEY,
        });

        await service.generateText(
          decisionRequest,
          LLMProvider.GEMINI,
          USER_ID,
        );

        expect(userAiKeys.markRejected).toHaveBeenCalledWith(
          USER_ID,
          USER_AI_PROVIDERS.TYPESAFE,
        );
        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith(USER_OPENAI_KEY);
      });
    });

    describe("categoriseWithJev (category selection)", () => {
      it("does not call Jev for a user on their own account without a TypeSafe key", async () => {
        const fetchMock = jest.spyOn(global, "fetch");
        const { service } = makeService(configWithJev, {
          anthropic: USER_ANTHROPIC_KEY,
        });

        expect(await service.categoriseWithJev(categoriseParams)).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it("calls Jev with the user's TypeSafe key", async () => {
        const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
          new Response(
            JSON.stringify({
              model: JEV.DEFAULT_MODEL,
              answers: {
                category: {
                  type: "choice",
                  choice: "1",
                  confidence: 1,
                  probabilities: { "0": 0, "1": 1 },
                },
              },
              usage: { input_tokens: 10, output_tokens: 1 },
            }),
          ),
        );
        const { service } = makeService(configWithJev, {
          typesafe: USER_JEV_KEY,
        });

        const result = await service.categoriseWithJev(categoriseParams);

        expect(result?.categoryName).toBe("QA passed");
        expect(jevAuthorization(fetchMock).Authorization).toBe(
          `Bearer ${USER_JEV_KEY}`,
        );
      });

      const confidentJevAnswer = () =>
        new Response(
          JSON.stringify({
            model: JEV.DEFAULT_MODEL,
            answers: {
              category: {
                type: "choice",
                choice: "1",
                confidence: 1,
                probabilities: { "0": 0, "1": 1 },
              },
            },
            usage: { input_tokens: 10, output_tokens: 1 },
          }),
        );

      it("accepted-answer audit: does not report the accepted pick for a user on their own AI account, so no audit bills their key", async () => {
        jest.spyOn(global, "fetch").mockResolvedValue(confidentJevAnswer());
        const onAccepted = jest.fn();
        const { service } = makeService(configWithJev, {
          openai: USER_OPENAI_KEY,
          typesafe: USER_JEV_KEY,
        });

        const result = await service.categoriseWithJev(
          categoriseParams,
          undefined,
          onAccepted,
        );

        expect(result?.categoryName).toBe("QA passed");
        expect(onAccepted).not.toHaveBeenCalled();
      });

      it("accepted-answer audit: reports the accepted pick when only Jev runs on the user's key", async () => {
        jest.spyOn(global, "fetch").mockResolvedValue(confidentJevAnswer());
        const onAccepted = jest.fn();
        const { service } = makeService(configWithJev, {
          typesafe: USER_JEV_KEY,
        });

        await service.categoriseWithJev(
          categoriseParams,
          undefined,
          onAccepted,
        );

        expect(onAccepted).toHaveBeenCalledTimes(1);
      });
    });

    describe("chatWithTools (Ask AI)", () => {
      const toolParams = {
        messages: [{ role: "user" as const, content: "find invoices" }],
        userId: USER_ID,
      };

      it("runs tool steps on the user's OpenAI key", async () => {
        mockOpenAIChatCreate.mockResolvedValue(openAiAnswer("done"));
        const { service } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
        });

        const message = await service.chatWithTools(toolParams);

        expect(message.content).toBe("done");
        expect(mockOpenAIKeyUsed).toHaveBeenCalledWith(USER_OPENAI_KEY);
      });

      it("runs tool steps on the user's Anthropic key when that is their only provider", async () => {
        mockAnthropicMessagesCreate.mockResolvedValue(anthropicAnswer("done"));
        const { service } = makeService(ownAccountConfig, {
          anthropic: USER_ANTHROPIC_KEY,
        });

        await service.chatWithTools(toolParams);

        expect(mockOpenAIChatCreate).not.toHaveBeenCalled();
        expect(mockAnthropicKeyUsed).toHaveBeenCalledWith(USER_ANTHROPIC_KEY);
      });

      it("surfaces a refused key instead of trying BearlyMail's Anthropic key", async () => {
        mockOpenAIChatCreate.mockRejectedValue(authError());
        const { service } = makeService(ownAccountConfig, {
          openai: USER_OPENAI_KEY,
        });

        await expect(service.chatWithTools(toolParams)).rejects.toBeInstanceOf(
          UserAiKeyRejectedException,
        );
        expect(mockAnthropicMessagesCreate).not.toHaveBeenCalled();
      });
    });
  });
});
