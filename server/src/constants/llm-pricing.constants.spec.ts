import { readdirSync, readFileSync } from "fs";
import * as path from "path";

import { JEV } from "./jev.constants";
import {
  estimateCostUsd,
  isModelPriced,
  normaliseModelId,
} from "./llm-pricing.constants";

describe("estimateCostUsd", () => {
  it("prices gemini flash-lite input/output per million", () => {
    // 1M prompt @ $0.25 + 1M completion @ $1.50
    expect(
      estimateCostUsd("gemini", "gemini-3.1-flash-lite", 1_000_000, 1_000_000),
    ).toBeCloseTo(1.75, 6);
  });

  it("longest prefix wins: flash-lite is not swallowed by the flash entry", () => {
    const lite = estimateCostUsd(
      "gemini",
      "gemini-3.1-flash-lite-preview",
      1_000_000,
      0,
    );
    const flash = estimateCostUsd("gemini", "gemini-3.1-flash", 1_000_000, 0);
    expect(lite).toBeCloseTo(0.25, 6);
    expect(flash).toBeCloseTo(0.5, 6);
  });

  it("matches versioned bedrock model ids by prefix", () => {
    expect(
      estimateCostUsd("bedrock", "amazon.nova-micro-v1:0", 1_000_000, 0),
    ).toBeCloseTo(0.037, 6);
  });

  it("prices the APAC inference profile production calls Nova Micro through", () => {
    expect(
      estimateCostUsd(
        "bedrock",
        "apac.amazon.nova-micro-v1:0",
        1_000_000,
        1_000_000,
      ),
    ).toBeCloseTo(0.185, 6);
  });

  it("prices Jev on input tokens only, for every jev version", () => {
    expect(
      estimateCostUsd("typesafe", "jev-1.13.0", 1_000_000, 1_000_000),
    ).toBeCloseTo(0.042, 6);
    expect(estimateCostUsd("typesafe", "jev-1.14.0", 1_000_000, 0)).toBeCloseTo(
      0.042,
      6,
    );
    expect(estimateCostUsd("typesafe", "jev-1.16.0", 1_000_000, 0)).toBeCloseTo(
      0.042,
      6,
    );
  });

  it("does not price gemini-3.5-flash-lite as gemini-3.5-flash", () => {
    expect(
      estimateCostUsd("gemini", "gemini-3.5-flash-lite", 1_000_000, 1_000_000),
    ).toBeCloseTo(2.8, 6);
  });

  it("prices gemini-3.6-flash separately from gemini-3.5-flash", () => {
    expect(
      estimateCostUsd("gemini", "gemini-3.6-flash", 1_000_000, 1_000_000),
    ).toBeCloseTo(4.5, 6);
  });

  it("does not price gpt-5.4-nano as gpt-5.4", () => {
    expect(
      estimateCostUsd("openai", "gpt-5.4-nano", 1_000_000, 1_000_000),
    ).toBeCloseTo(1.45, 6);
  });

  it("prices Opus 4.5+ at a third of Opus 4 / 4.1", () => {
    expect(
      estimateCostUsd("anthropic", "claude-opus-4-1-20250805", 1_000_000, 0),
    ).toBeCloseTo(15, 6);
    expect(
      estimateCostUsd("anthropic", "claude-opus-4-6", 1_000_000, 0),
    ).toBeCloseTo(5, 6);
  });

  it("prices the category embedding model", () => {
    expect(
      estimateCostUsd("openai", "text-embedding-3-small", 1_000_000, 0),
    ).toBeCloseTo(0.02, 6);
  });

  it("claude-cli is free regardless of model string", () => {
    expect(estimateCostUsd("claude-cli", "claude-opus-4", 5_000_000, 1)).toBe(
      0,
    );
  });

  it("returns null for unknown providers and unknown models", () => {
    expect(estimateCostUsd("mystery", "model-x", 1000, 1000)).toBeNull();
    expect(estimateCostUsd("gemini", "gemini-99-ultra", 1000, 1000)).toBeNull();
  });

  it("does not price an unlisted point release as its base model", () => {
    expect(isModelPriced("openai", "gpt-5.5")).toBe(false);
    expect(isModelPriced("gemini", "gemini-3.10-flash")).toBe(false);
  });

  it("is case-insensitive on provider and model", () => {
    expect(
      estimateCostUsd("GEMINI", "Gemini-3.1-Flash-Lite", 1_000_000, 0),
    ).toBeCloseTo(0.25, 6);
  });
});

describe("normaliseModelId", () => {
  it.each([
    ["apac.amazon.nova-micro-v1:0", "amazon.nova-micro-v1:0"],
    ["us.amazon.nova-lite-v1:0", "amazon.nova-lite-v1:0"],
    ["global.anthropic.claude-sonnet-4-6", "anthropic.claude-sonnet-4-6"],
    [
      "arn:aws:bedrock:ap-southeast-2:123456789012:inference-profile/apac.amazon.nova-micro-v1:0",
      "amazon.nova-micro-v1:0",
    ],
    ["models/gemini-3.1-flash-lite", "gemini-3.1-flash-lite"],
    ["publishers/google/models/gemini-3.6-flash", "gemini-3.6-flash"],
    ["openai/gpt-5.4-mini", "gpt-5.4-mini"],
    ["gpt-5.4-mini-2026-03-17", "gpt-5.4-mini"],
    ["claude-sonnet-4-5-20250929", "claude-sonnet-4-5"],
    ["claude-sonnet-4-6@20260217", "claude-sonnet-4-6"],
    ["claude-haiku-4-5-latest", "claude-haiku-4-5"],
    ["  JEV-1.14.0 ", "jev-1.14.0"],
    // Preview tags aren't dates; the longest-prefix match handles them.
    [
      "gemini-3.1-flash-lite-preview-05-20",
      "gemini-3.1-flash-lite-preview-05-20",
    ],
  ])("%s → %s", (raw, normalised) => {
    expect(normaliseModelId(raw)).toBe(normalised);
  });

  it("leaves a plain id alone and tolerates a missing one", () => {
    expect(normaliseModelId("gemini-3.6-flash")).toBe("gemini-3.6-flash");
    expect(normaliseModelId(undefined)).toBe("");
  });

  it.each([
    ["gemini", "models/gemini-3.1-flash-lite"],
    ["gemini", "gemini-3.1-flash-lite-preview-05-20"],
    ["openai", "gpt-4o-2024-08-06"],
    ["anthropic", "claude-sonnet-4-5-20250929"],
    ["bedrock", "au.amazon.nova-micro-v1:0"],
    [JEV.PROVIDER, "typesafe/jev-1.14.0"],
  ])("prices %s %s after normalising", (provider, model) => {
    expect(isModelPriced(provider, model)).toBe(true);
  });
});

/**
 * Every model id BearlyMail can be configured to call must have a price, or
 * its calls silently drop out of the AI cost figures. This scans the server
 * source (code, not comments) and the env templates for model ids, so a new
 * default or fallback model fails here until it's priced.
 */
describe("every configured model has a price", () => {
  const SERVER_ROOT = path.resolve(__dirname, "../..");
  const REPO_ROOT = path.resolve(SERVER_ROOT, "..");
  const PRICING_FILE = path.join(__dirname, "llm-pricing.constants.ts");
  const ENV_TEMPLATES = [
    path.join(SERVER_ROOT, ".env.example"),
    path.join(REPO_ROOT, ".env.selfhost.example"),
  ];
  /**
   * Set outside this repo: production's BEDROCK_MODEL lives in the private
   * bearlymail-infra repo (infrastructure/lib/bedrock-model.ts). It went
   * unpriced from September to December 2026 (about a quarter of all calls).
   */
  const EXTERNALLY_CONFIGURED_MODELS = ["apac.amazon.nova-micro-v1:0"];

  /** Model-id family → provider it is logged under. */
  const PROVIDER_BY_FAMILY: Array<[RegExp, string]> = [
    [/^gemini-/, "gemini"],
    [/^(?:gpt-|o\d|text-embedding-)/, "openai"],
    [/^claude-(?:sonnet|opus|haiku)-/, "anthropic"],
    [/^(?:[a-z-]+\.)?amazon\.nova-/, "bedrock"],
    [/^jev-/, JEV.PROVIDER],
  ];
  const QUOTED_MODEL_ID =
    /["'`]((?:[a-z-]{2,7}\.)?amazon\.nova-[\w.:-]+|gemini-\d[\w.-]*|gpt-\d[\w.-]*|o\d(?:-[a-z]+)?|text-embedding-[\w-]+|claude-(?:sonnet|opus|haiku)-[\w.-]+|jev-\d[\w.-]*)["'`]/g;
  const ENV_MODEL_LINE = /^\s*#?\s*[A-Z_]+_MODEL=([^\s#]+)/gm;
  const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
  const LINE_COMMENT = /(^|[^:])\/\/.*$/gm;

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return sourceFiles(fullPath);
      const isSource =
        entry.name.endsWith(".ts") && !entry.name.endsWith(".spec.ts");
      return isSource && fullPath !== PRICING_FILE ? [fullPath] : [];
    });
  }

  function modelIdsInSource(): string[] {
    return sourceFiles(path.join(SERVER_ROOT, "src")).flatMap((file) => {
      const code = readFileSync(file, "utf8")
        .replace(BLOCK_COMMENT, "")
        .replace(LINE_COMMENT, "$1");
      return [...code.matchAll(QUOTED_MODEL_ID)].map((match) => match[1]);
    });
  }

  function modelIdsInEnvTemplates(): string[] {
    return ENV_TEMPLATES.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(ENV_MODEL_LINE)].map(
        (match) => match[1],
      ),
    );
  }

  function providerFor(model: string): string | undefined {
    return PROVIDER_BY_FAMILY.find(([family]) => family.test(model))?.[1];
  }

  const configuredModels = [
    ...new Set([
      ...modelIdsInSource(),
      ...modelIdsInEnvTemplates(),
      ...EXTERNALLY_CONFIGURED_MODELS,
    ]),
  ].sort();

  it("finds the models the code defaults to", () => {
    expect(configuredModels).toEqual(
      expect.arrayContaining([
        "gemini-3.1-flash-lite",
        "gemini-3.6-flash",
        "gpt-5.4-mini",
        "claude-sonnet-4-6",
        "amazon.nova-micro-v1:0",
        "text-embedding-3-small",
        "jev-1.16.0",
      ]),
    );
  });

  it.each(configuredModels)("%s has a price", (model) => {
    const provider = providerFor(model);
    expect(provider).toBeDefined();
    expect(isModelPriced(provider as string, model)).toBe(true);
  });
});
