import { GITHUB_ACTOR_KINDS } from "../constants/github-notification.constants";
import { JEV } from "../constants/jev.constants";
import { isGithubSenderEmail } from "../constants/platform-pinning.constants";
import { parseGithubFactsFields } from "../github/github-facts-fields";
import {
  type JevRequest,
  JevUnsupportedRequestError,
  requestJev,
} from "./jev-system-one";
import type { CategoriseFromSummaryParams } from "./llm-categorise-summary";
import { getPrompt, UTILITY_PROMPT_IDS } from "./prompts";

export interface JevCategoryAnswer {
  type: typeof JEV.QUESTION_TYPE;
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
}

export interface JevCategoryResponse {
  model: string;
  answers: Record<string, JevCategoryAnswer>;
  usage: { input_tokens: number; output_tokens: number };
}

export function buildJevCategoryRequest(
  params: CategoriseFromSummaryParams,
  model: string,
) {
  if (
    !params.categories.length ||
    params.categories.length >= JEV.MAX_OPTIONS
  ) {
    throw new JevUnsupportedRequestError(
      "Jev category count exceeds Choice capacity or is empty",
    );
  }
  const prompt = getPrompt(
    isGithubMail(params)
      ? UTILITY_PROMPT_IDS.CATEGORISE_SUMMARY_JEV_GITHUB
      : UTILITY_PROMPT_IDS.CATEGORISE_SUMMARY_JEV,
  );
  if (!prompt?.prompt)
    throw new JevUnsupportedRequestError(
      "Jev categorisation prompt is missing",
    );
  const criteria: Record<string, string> = Object.fromEntries(
    params.categories.map((category, index) => [
      String(index + 1),
      category.description
        ? `${category.name} — ${category.description}`
        : category.name,
    ]),
  );
  criteria[JEV.OTHER_OPTION] =
    "Other: no listed category reasonably fits after respecting exclusions.";
  return {
    state: {
      subject: params.subject,
      senderName: params.senderName || "",
      senderEmail: params.senderEmail || "",
      summary: params.summary,
      githubFacts: params.githubFacts || "",
      // Named fields as well as the prose line: Jev split its probability
      // between human and bot categories on human PRs delivered by GitHub's
      // relay address until the actor was spelled out.
      ...parseGithubFactsFields(params.githubFacts),
      senderRole: describeGithubSenderRole(params),
    },
    model,
    questions: {
      [JEV.QUESTION_ID]: {
        type: JEV.QUESTION_TYPE,
        instructions: prompt.prompt,
        criteria,
      },
    },
  };
}

export async function requestJevCategory(
  request: JevRequest,
  apiKey: string,
): Promise<JevCategoryResponse> {
  return (await requestJev(request, apiKey)) as JevCategoryResponse;
}

/**
 * Who actually acted on a GitHub notification. GitHub's relay address reads
 * like an automated sender; the facts line's event actor says otherwise.
 * Undefined for non-GitHub mail.
 */
function describeGithubSenderRole(
  params: CategoriseFromSummaryParams,
): string | undefined {
  if (!isGithubMail(params)) return undefined;
  const event = parseGithubFactsFields(params.githubFacts).githubEvent ?? "";
  if (event.includes(` by ${GITHUB_ACTOR_KINDS.BOT}`))
    return "bot acting on GitHub (delivered by GitHub's notification relay)";
  if (event.includes(` by ${GITHUB_ACTOR_KINDS.HUMAN}`))
    return `human GitHub user ${params.senderName || ""} (delivered by GitHub's notification relay, which is not itself the actor)`;
  return "GitHub notification relay; decide the actor from the summary";
}

/**
 * GitHub mail gets its own instructions: a production replay (2026-11-30)
 * showed they lift Jev's acceptance on GitHub notifications from ~4% to ~70%
 * but cost a little on other mail, which keeps the general prompt.
 */
function isGithubMail(params: CategoriseFromSummaryParams): boolean {
  return (
    isGithubSenderEmail(params.senderEmail ?? undefined) ||
    Boolean(params.githubFacts?.trim())
  );
}
