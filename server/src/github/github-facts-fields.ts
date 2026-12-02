/**
 * The GitHub facts line (`formatGithubFactsForPrompt`) split back into named
 * fields, for consumers that take structured input (Jev's state) rather than a
 * prose line. Kept apart from the formatter's heavier module so the Lambda's
 * categoriser can import it; the two share the field separator.
 */
export const GITHUB_FACTS_FIELD_SEPARATOR = " · ";

export interface GithubFactsFields {
  githubItem?: string;
  githubState?: string;
  githubEvent?: string;
  githubPrAuthor?: string;
  githubIssueAuthor?: string;
  githubProjectStatus?: string;
}

const FIELD_BY_LABEL: Record<string, keyof GithubFactsFields> = {
  item: "githubItem",
  state: "githubState",
  event: "githubEvent",
  "pr author": "githubPrAuthor",
  "issue author": "githubIssueAuthor",
  "project status": "githubProjectStatus",
};

const LABELLED_FIELD = /^([A-Za-z ]+): (.+)$/;

export function parseGithubFactsFields(
  facts: string | null | undefined,
): GithubFactsFields {
  const fields: GithubFactsFields = {};
  for (const part of (facts ?? "").split(GITHUB_FACTS_FIELD_SEPARATOR)) {
    const match = part.match(LABELLED_FIELD);
    const field = match && FIELD_BY_LABEL[match[1].trim().toLowerCase()];
    if (field) fields[field] = match[2];
  }
  return fields;
}
