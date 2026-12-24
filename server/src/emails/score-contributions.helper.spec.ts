import {
  calculateScoreContributions,
  criticalUrgencyFloorBoost,
  raiseUrgencyForOutageReport,
} from "./score-contributions.helper";

describe("criticalUrgencyFloorBoost (#577)", () => {
  it("lifts maximum urgency with no goal match from Low (40) to HIGH (75)", () => {
    const { urgencyContribution } = calculateScoreContributions({
      urgencyScore: 100,
      goalAlignmentScore: 0,
    });
    expect(urgencyContribution).toBe(40);
    expect(criticalUrgencyFloorBoost(100, urgencyContribution)).toBe(35);
  });

  it("adds nothing below the critical threshold or when already High", () => {
    expect(criticalUrgencyFloorBoost(89, 30)).toBe(0);
    expect(criticalUrgencyFloorBoost(95, 82)).toBe(0);
  });
});

describe("raiseUrgencyForOutageReport (#577)", () => {
  const mail = (subject: string) =>
    ({ subject, body: "", htmlBody: null, unsubscribeOptions: null }) as never;

  it("raises an outage report to critical urgency", () => {
    const out = raiseUrgencyForOutageReport(mail("Server down - need help"), {
      urgencyScore: 60,
    });
    expect(out.urgencyScore).toBe(90);
  });

  it("leaves bare urgency words and already-critical scores alone", () => {
    const weak = { urgencyScore: 60 };
    expect(raiseUrgencyForOutageReport(mail("URGENT: verify"), weak)).toBe(
      weak,
    );
    expect(
      raiseUrgencyForOutageReport(mail("Server down"), { urgencyScore: 97 })
        .urgencyScore,
    ).toBe(97);
  });
});
