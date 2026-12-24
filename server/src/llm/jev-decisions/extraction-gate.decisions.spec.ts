import {
  JEV_DECISION_KINDS,
  JEV_DISABLED_DECISION_KINDS,
} from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import {
  parseRuleSanityResponse,
  RULE_SANITY_VERDICTS,
} from "../llm-rule-sanity";
import { JEV_DECISION_REGISTRY } from "./jev-decision.registry";

const noul = (value: number): JevAnswer => ({ type: "noul", noul: value });
const choice = (value: string, confidence: number): JevAnswer => ({
  type: "choice",
  choice: value,
  confidence,
  probabilities: {},
});

describe("extraction gates", () => {
  describe("meeting proposal", () => {
    const definition =
      JEV_DECISION_REGISTRY[JEV_DECISION_KINDS.MEETING_PROPOSAL_GATE];

    it("asks Jev first, like every decision", () => {
      expect(
        JEV_DISABLED_DECISION_KINDS.has(
          JEV_DECISION_KINDS.MEETING_PROPOSAL_GATE,
        ),
      ).toBe(false);
    });

    it("answers 'no proposal' in the prompt's full JSON contract", () => {
      const outcome = definition.compose({}, { hasProposal: noul(0.04) });
      expect(outcome).toEqual({
        output: {
          hasProposal: false,
          bookingInvited: false,
          proposedLocalTime: null,
          proposedLocalTimeEnd: null,
          proposedLocalDate: null,
          proposedTimezone: null,
          proposedTimeText: null,
          topic: null,
          durationMinutes: null,
        },
        generationRequired: false,
        usedKeys: ["hasProposal"],
      });
    });

    it("hands a likely proposal to the prompt, which extracts the time", () => {
      expect(
        definition.compose({}, { hasProposal: noul(0.93) }).generationRequired,
      ).toBe(true);
    });
  });

  describe("category rule sanity", () => {
    const definition =
      JEV_DECISION_REGISTRY[JEV_DECISION_KINDS.RULE_SANITY_ACCEPT];

    it("asks Jev first, like every decision", () => {
      expect(
        JEV_DISABLED_DECISION_KINDS.has(JEV_DECISION_KINDS.RULE_SANITY_ACCEPT),
      ).toBe(false);
    });

    it("signs off a sound rule in a shape the existing parser accepts", () => {
      const outcome = definition.compose(
        {},
        { verdict: choice(RULE_SANITY_VERDICTS.ACCEPT, 0.91) },
      );
      expect(outcome.generationRequired).toBe(false);
      expect(parseRuleSanityResponse(JSON.stringify(outcome.output))).toEqual({
        verdict: RULE_SANITY_VERDICTS.ACCEPT,
        confidence: 0.91,
        reason: "Jev judged the rule sound as written (confidence 91%).",
        betterCategoryName: null,
        suggestedRevision: null,
      });
    });

    it.each([RULE_SANITY_VERDICTS.REJECT, RULE_SANITY_VERDICTS.REVISE])(
      "leaves a %s verdict to the strong model, which writes the better category or revision",
      (verdict) => {
        expect(
          definition.compose({}, { verdict: choice(verdict, 0.99) })
            .generationRequired,
        ).toBe(true);
      },
    );
  });
});
