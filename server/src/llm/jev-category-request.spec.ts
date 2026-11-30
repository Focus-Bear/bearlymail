import { JEV } from "../constants/jev.constants";
import { buildJevCategoryRequest } from "./jev-category-request";
import { getPrompt, UTILITY_PROMPT_IDS } from "./prompts";

const CATEGORIES = [
  { name: "✅ PR Merged Notifications", description: "Merged PRs" },
  { name: "🤖 GitHub Bot PR Updates", description: "Bot PR activity" },
];
const GITHUB_FACTS =
  "Item: PR #3269 Focus-Bear/Mac-App · state: merged · event: merged by human (jeznag) · PR author: human (prashantwtl)";

function build(overrides: Record<string, unknown>) {
  return buildJevCategoryRequest(
    {
      subject: "Merged #3269",
      summary: "The PR was merged.",
      categories: CATEGORIES,
      ...overrides,
    },
    JEV.DEFAULT_MODEL,
  );
}

describe("buildJevCategoryRequest", () => {
  it("gives GitHub mail the GitHub instructions, named facts and the real actor", () => {
    const request = build({
      senderName: "prashantwtl",
      senderEmail: "notifications@github.com",
      githubFacts: GITHUB_FACTS,
    });

    expect(request.questions[JEV.QUESTION_ID].instructions).toBe(
      getPrompt(UTILITY_PROMPT_IDS.CATEGORISE_SUMMARY_JEV_GITHUB)?.prompt,
    );
    expect(request.state).toEqual(
      expect.objectContaining({
        githubFacts: GITHUB_FACTS,
        githubState: "merged",
        githubEvent: "merged by human (jeznag)",
        githubPrAuthor: "human (prashantwtl)",
        senderRole: expect.stringMatching(/^human GitHub user prashantwtl/),
      }),
    );
  });

  it("says a bot acted when the facts name a bot actor", () => {
    const request = build({
      senderEmail: "notifications@github.com",
      githubFacts: "Item: PR #1 o/r · event: commented by bot (claude[bot])",
    });
    expect(request.state.senderRole).toMatch(/^bot acting on GitHub/);
  });

  it("keeps the general instructions and plain state for other mail", () => {
    const request = build({ senderEmail: "billing@xero.com" });

    expect(request.questions[JEV.QUESTION_ID].instructions).toBe(
      getPrompt(UTILITY_PROMPT_IDS.CATEGORISE_SUMMARY_JEV)?.prompt,
    );
    expect(request.state).toEqual({
      subject: "Merged #3269",
      senderName: "",
      senderEmail: "billing@xero.com",
      summary: "The PR was merged.",
      githubFacts: "",
      senderRole: undefined,
    });
  });

  it("treats a thread with GitHub facts as GitHub mail whatever the sender", () => {
    const request = build({
      senderEmail: "someone@forwarder.example",
      githubFacts: GITHUB_FACTS,
    });
    expect(request.questions[JEV.QUESTION_ID].instructions).toBe(
      getPrompt(UTILITY_PROMPT_IDS.CATEGORISE_SUMMARY_JEV_GITHUB)?.prompt,
    );
  });
});
