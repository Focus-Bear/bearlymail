// Promptfoo drops the response when a file assertion throws, so the provider
// also writes each accept/defer decision here for the runner's acceptance gate.
// Cases are matched by an explicit index: promptfoo trims and re-serialises
// vars in its report, so var values are not a stable key.
const fs = require("node:fs");
const CASE_INDEX_KEY = "jevCaseIndex";

const caseIndexOf = (testCase) => testCase?.metadata?.[CASE_INDEX_KEY];

function recordDecision(testCase, accepted, answers) {
  const log = process.env.JEV_EVAL_DECISION_LOG;
  if (log)
    fs.appendFileSync(
      log,
      `${JSON.stringify({ caseIndex: caseIndexOf(testCase), accepted, answers })}\n`,
    );
}

function readDecisions(log) {
  if (!fs.existsSync(log)) return [];
  return fs
    .readFileSync(log, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function readAcceptedCases(log) {
  return new Set(
    readDecisions(log)
      .filter((decision) => decision.accepted)
      .map((decision) => decision.caseIndex),
  );
}

/** What Jev answered in each case, so a failed check shows how far off it was. */
function readAnswers(log) {
  return new Map(
    readDecisions(log).map(({ caseIndex, answers }) => [caseIndex, answers]),
  );
}

module.exports = {
  CASE_INDEX_KEY,
  caseIndexOf,
  recordDecision,
  readAcceptedCases,
  readAnswers,
};
