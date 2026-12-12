import type OpenAI from "openai";

import { RATIOS } from "../constants/percentages";
import type { LLMRequest } from "./llm.types";
import { generateWithOpenAIStandardModel } from "./openai-text-generation";

function sendRequest(request: LLMRequest) {
  const create = jest.fn().mockResolvedValue({
    choices: [{ message: { content: "{}" } }],
  });
  const openaiClient = {
    chat: { completions: { create } },
  } as unknown as OpenAI;
  return generateWithOpenAIStandardModel({
    openaiClient,
    request,
    model: "gpt-4o-mini",
    userId: undefined,
    startTime: Date.now(),
    tokenUsage: { logUsage: jest.fn() },
    logger: { error: jest.fn() },
  }).then(() => create.mock.calls[0][0]);
}

describe("generateWithOpenAIStandardModel", () => {
  it("keeps an explicit temperature of 0 instead of the default", async () => {
    const params = await sendRequest({ prompt: "Classify", temperature: 0 });

    expect(params.temperature).toBe(0);
  });

  it("defaults the temperature when the caller sets none", async () => {
    const params = await sendRequest({ prompt: "Write a reply" });

    expect(params.temperature).toBe(RATIOS.SEVENTY_PERCENT);
  });
});
