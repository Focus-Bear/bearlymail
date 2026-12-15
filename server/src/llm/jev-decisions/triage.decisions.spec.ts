import { JEV_DECISION_KINDS } from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import { JEV_DECISION_REGISTRY } from "./jev-decision.registry";

const TRIAGE = JEV_DECISION_REGISTRY[JEV_DECISION_KINDS.BATCH_PRIORITY_TRIAGE];
const EMAIL_KEYS = ["ack", "outage", "unsure", "missing"];
const noul = (value: number): JevAnswer => ({ type: "noul", noul: value });

describe("batch-priority-triage Jev decision", () => {
  it("asks one yes/no per email, naming its exact key", () => {
    const questions = TRIAGE.questions({ emailKeys: ["ack", "outage"] });

    expect(Object.keys(questions)).toEqual(["email_0", "email_1"]);
    expect(questions.email_1.instructions).toContain('key "outage"');
  });

  it("skips only confident no answers and re-analyses everything else", () => {
    const outcome = TRIAGE.compose(
      { emailKeys: EMAIL_KEYS },
      {
        email_0: noul(0.02),
        email_1: noul(0.97),
        email_2: noul(0.3),
      },
    );

    expect(outcome.output).toEqual({
      results: [
        expect.objectContaining({ key: "ack", needsReanalysis: false }),
        expect.objectContaining({ key: "outage", needsReanalysis: true }),
        expect.objectContaining({ key: "unsure", needsReanalysis: true }),
        expect.objectContaining({ key: "missing", needsReanalysis: true }),
      ],
    });
    expect(outcome.generationRequired).toBe(false);
    expect(outcome.usedKeys).toEqual(["email_0"]);
  });

  it("has nothing to gate when every email is re-analysed", () => {
    const outcome = TRIAGE.compose(
      { emailKeys: ["outage"] },
      { email_0: noul(0.9) },
    );

    expect(outcome.usedKeys).toEqual([]);
  });
});
