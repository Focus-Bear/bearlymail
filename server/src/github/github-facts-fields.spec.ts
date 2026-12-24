import { parseGithubFactsFields } from "./github-facts-fields";

describe("parseGithubFactsFields", () => {
  it("names each labelled fact and ignores unlabelled notes", () => {
    expect(
      parseGithubFactsFields(
        "Item: PR #3269 Focus-Bear/Mac-App · state: merged · event: merged by human (jeznag) · PR author: human (prashantwtl) · project status: QA passed (Mac App roadmap) · checks: failing · no fetched status",
      ),
    ).toEqual({
      githubItem: "PR #3269 Focus-Bear/Mac-App",
      githubState: "merged",
      githubEvent: "merged by human (jeznag)",
      githubPrAuthor: "human (prashantwtl)",
      githubProjectStatus: "QA passed (Mac App roadmap)",
    });
  });

  it("returns no fields for missing facts", () => {
    expect(parseGithubFactsFields(undefined)).toEqual({});
    expect(parseGithubFactsFields("")).toEqual({});
  });
});
