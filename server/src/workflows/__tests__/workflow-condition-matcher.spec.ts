import { SENDER_NAME_MATCH } from "../../constants/workflow-condition.constants";
import { WorkflowCondition } from "../types/workflow.types";
import {
  matchesWorkflowCondition,
  normalizeSenderName,
} from "../workflow-condition-matcher";

const input = {
  from: "notifications@github.com",
  fromName: "GitHub",
  subject:
    "[Focus-Bear/Mac-App] Run failed: Check Translations - main (abc1234)",
  body: "Check Translations: Some jobs were not successful",
  category: "cat-1",
  priority: "low",
};

const condition = (
  overrides: Partial<WorkflowCondition>,
): WorkflowCondition => ({
  fromPatterns: [],
  subjectPatterns: [],
  ...overrides,
});

describe("matchesWorkflowCondition", () => {
  it("treats empty pattern lists as 'any'", () => {
    expect(matchesWorkflowCondition(condition({}), input)).toBe(true);
  });

  it("ANDs fields and ORs patterns within a field", () => {
    expect(
      matchesWorkflowCondition(
        condition({
          fromPatterns: ["*@github.com"],
          subjectPatterns: ["nope", "check translations"],
        }),
        input,
      ),
    ).toBe(true);
    expect(
      matchesWorkflowCondition(
        condition({
          fromPatterns: ["*@github.com"],
          subjectPatterns: ["nope"],
        }),
        input,
      ),
    ).toBe(false);
  });

  it("matches body patterns against the body", () => {
    expect(
      matchesWorkflowCondition(
        condition({ bodyPatterns: ["some jobs were not successful"] }),
        input,
      ),
    ).toBe(true);
    expect(
      matchesWorkflowCondition(
        condition({ bodyPatterns: ["requested your review"] }),
        input,
      ),
    ).toBe(false);
  });

  it("still honours category and priority filters", () => {
    expect(
      matchesWorkflowCondition(condition({ categories: ["cat-2"] }), input),
    ).toBe(false);
    expect(
      matchesWorkflowCondition(condition({ priorityLevels: ["low"] }), input),
    ).toBe(true);
  });

  describe("sender name", () => {
    const SHARED_ADDRESS = "info@email.meetup.com";
    const meetup = (fromName: string) => ({
      ...input,
      from: SHARED_ADDRESS,
      fromName,
    });
    const archiveOneGroup = condition({
      fromPatterns: [SHARED_ADDRESS],
      fromNamePatterns: ["Men's ADHD Support Group National"],
      fromNameMatch: SENDER_NAME_MATCH.EXACT,
    });

    it("archives one sender on a shared address and keeps the others", () => {
      expect(
        matchesWorkflowCondition(
          archiveOneGroup,
          meetup('"Men\'s ADHD Support Group National"'),
        ),
      ).toBe(true);
      expect(
        matchesWorkflowCondition(
          archiveOneGroup,
          meetup("Melbourne Rust Meetup"),
        ),
      ).toBe(false);
    });

    it("compares exact names ignoring case, outer quotes and spacing", () => {
      expect(
        matchesWorkflowCondition(
          archiveOneGroup,
          meetup("  men's adhd  SUPPORT group national "),
        ),
      ).toBe(true);
      expect(
        matchesWorkflowCondition(
          archiveOneGroup,
          meetup("Men's ADHD Support Group National Melbourne"),
        ),
      ).toBe(false);
    });

    it("matches an accented name whichever way it is encoded", () => {
      const composed = "Café Montréal";
      const decomposed = composed.normalize("NFD");
      expect(decomposed).not.toBe(composed);
      for (const fromNameMatch of Object.values(SENDER_NAME_MATCH)) {
        for (const [pattern, name] of [
          [composed, decomposed],
          [decomposed, composed],
        ]) {
          expect(
            matchesWorkflowCondition(
              condition({ fromNamePatterns: [pattern], fromNameMatch }),
              meetup(name),
            ),
          ).toBe(true);
        }
      }
    });

    it("ANDs the name with the address", () => {
      expect(
        matchesWorkflowCondition(archiveOneGroup, {
          ...input,
          from: "someone@example.com",
          fromName: "Men's ADHD Support Group National",
        }),
      ).toBe(false);
    });

    it("uses pattern syntax (substring, glob, regex) when not exact", () => {
      const contains = (pattern: string) =>
        condition({
          fromNamePatterns: [pattern],
          fromNameMatch: SENDER_NAME_MATCH.CONTAINS,
        });
      const name = meetup("Jimmy Clare via LinkedIn");
      expect(matchesWorkflowCondition(contains("via linkedin"), name)).toBe(
        true,
      );
      expect(matchesWorkflowCondition(contains("* via LinkedIn"), name)).toBe(
        true,
      );
      expect(matchesWorkflowCondition(contains("/^jimmy/i"), name)).toBe(true);
      expect(matchesWorkflowCondition(contains("via GitHub"), name)).toBe(
        false,
      );
    });

    it("leaves rules without name patterns matching any name, or none", () => {
      const addressOnly = condition({ fromPatterns: [SHARED_ADDRESS] });
      expect(matchesWorkflowCondition(addressOnly, meetup("Anything"))).toBe(
        true,
      );
      expect(matchesWorkflowCondition(addressOnly, meetup(""))).toBe(true);
      expect(matchesWorkflowCondition(archiveOneGroup, meetup(""))).toBe(false);
    });
  });
});

describe("normalizeSenderName", () => {
  it("drops outer quotes and collapses whitespace", () => {
    expect(normalizeSenderName('  "Acme   Alerts" ')).toBe("Acme Alerts");
    expect(normalizeSenderName("'Acme'")).toBe("Acme");
    expect(normalizeSenderName("Men's Group")).toBe("Men's Group");
    expect(normalizeSenderName("")).toBe("");
  });

  it("gives the same result when a normalised name is normalised again", () => {
    // From: "'Ann Lee'" <ann@example.com>, as Outlook writes some names.
    expect(normalizeSenderName("\"'Ann Lee'\"")).toBe("Ann Lee");
    expect(normalizeSenderName("\"'Ann Lee' via Support\"")).toBe(
      "'Ann Lee' via Support",
    );
    expect(normalizeSenderName('""')).toBe("");
    expect(normalizeSenderName("\"' Ann Lee '\"")).toBe("Ann Lee");
  });

  it("copes with a name that is nothing but quotes, which any sender can write", () => {
    expect(normalizeSenderName('"'.repeat(100_000))).toBe("");
  });
});
