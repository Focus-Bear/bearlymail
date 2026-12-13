import { LLMProvider } from "./llm.types";
import { resolvePriorityProvider } from "./priority-provider.util";

describe("resolvePriorityProvider", () => {
  it.each([LLMProvider.GEMINI, LLMProvider.BEDROCK, LLMProvider.OPENAI])(
    "sends Jev's unsure cases to Gemini when the default provider is %s",
    (defaultProvider) => {
      expect(resolvePriorityProvider(undefined, defaultProvider)).toEqual({
        provider: LLMProvider.GEMINI,
        model: undefined,
      });
    },
  );

  it("keeps a claude-cli deployment on claude-cli", () => {
    expect(
      resolvePriorityProvider(undefined, LLMProvider.CLAUDE_CLI).provider,
    ).toBe(LLMProvider.CLAUDE_CLI);
  });

  it("uses Nova Micro when a caller asks for Bedrock", () => {
    expect(
      resolvePriorityProvider(LLMProvider.BEDROCK, LLMProvider.GEMINI),
    ).toEqual({
      provider: LLMProvider.BEDROCK,
      model: "amazon.nova-micro-v1:0",
    });
  });
});
