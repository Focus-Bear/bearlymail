import { LLMProvider } from "./llm.types";

/** Model for a caller that asks for Bedrock explicitly. */
const BEDROCK_PRIORITY_MODEL = "amazon.nova-micro-v1:0";

/**
 * Jev scores priority first, so this prompt only runs on what Jev wasn't
 * confident about. Those are the hard cases, so they go to Gemini (its default
 * model) rather than Nova Micro, which Jev already outperforms. claude-cli
 * deployments keep their own provider.
 */
export function resolvePriorityProvider(
  requested: LLMProvider | undefined,
  defaultProvider: LLMProvider,
): { provider: LLMProvider; model?: string } {
  const provider =
    requested ??
    (defaultProvider === LLMProvider.CLAUDE_CLI
      ? LLMProvider.CLAUDE_CLI
      : LLMProvider.GEMINI);
  const model =
    provider === LLMProvider.BEDROCK ? BEDROCK_PRIORITY_MODEL : undefined;
  return { provider, model };
}
