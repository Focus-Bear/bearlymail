import { EmailThread } from "../database/entities/email-thread.entity";
import {
  applyExplicitUrgencyWithoutAi,
  detectExplicitUrgency,
  EXPLICIT_URGENCY_SCORE,
} from "./explicit-urgency.helper";

const email = (
  subject: string,
  body = "",
  unsubscribeOptions: { oneClick: boolean; source: string } | null = null,
) =>
  ({
    subject,
    body,
    htmlBody: null,
    unsubscribeOptions,
  }) as unknown as Parameters<typeof detectExplicitUrgency>[0];

describe("detectExplicitUrgency", () => {
  it("flags the #560 report (urgent subject, outage body)", () => {
    expect(
      detectExplicitUrgency(
        email(
          "URGENT-SERVER IS DOWN",
          "Hi Davina, The server is down, need help URGENTLY. Thanks, Kim",
        ),
      ),
    ).toBe("URGENT");
  });

  it.each([
    ["Need this ASAP", "", "ASAP"],
    [
      "Quick question",
      "Our website went down an hour ago",
      "website went down",
    ],
    ["Status", "We have an outage in the EU region", "outage"],
    ["Help", "This is an emergency, please call me", "emergency"],
    ["Re: deploy", "production is offline since 9am", "production is offline"],
    ["URGENTE: servidor caído", "", "URGENTE"],
  ])("flags %s / %s", (subject, body, phrase) => {
    expect(detectExplicitUrgency(email(subject, body))).toBe(phrase);
  });

  it.each([
    ["Lunch on Friday?", "No rush, whenever suits."],
    ["Update", "This is not urgent, just FYI."],
    ["Update", "Nothing urgent here."],
    ["Re: invoice", "Thanks!\n\nIf this is urgent, please call 555-0100."],
    ["Re: invoice", "Thanks!\n\nIf it's urgent, ring the office."],
    ["Hello", "For urgent matters contact support@example.com"],
    ["Hello", "In case of emergency, call the front desk."],
    ["Hola", "No es urgente, cuando puedas."],
    ["Hola", "Si es urgente, llama a la oficina."],
  ])("ignores disclaimers: %s / %s", (subject, body) => {
    expect(detectExplicitUrgency(email(subject, body))).toBeNull();
  });

  it("ignores bulk mail that offers an unsubscribe", () => {
    expect(
      detectExplicitUrgency(
        email("URGENT: 50% off ends tonight", "", {
          oneClick: true,
          source: "header",
        }),
      ),
    ).toBeNull();
  });

  it("only scans the opening of a long body", () => {
    const longBody = `${"Routine status update. ".repeat(200)}Urgent!`;
    expect(detectExplicitUrgency(email("Weekly report", longBody))).toBeNull();
  });
});

describe("applyExplicitUrgencyWithoutAi", () => {
  it("raises a low thread to the urgent band and explains why", () => {
    const thread = { priorityScore: 0 } as EmailThread;
    applyExplicitUrgencyWithoutAi(thread, "URGENT");
    expect(thread.priorityScore).toBe(EXPLICIT_URGENCY_SCORE);
    expect(thread.prioritySource).toBe("rule");
    expect(thread.priorityExplanation?.dimensions.urgency.reasons[0]).toContain(
      "URGENT",
    );
  });

  it("never lowers a thread that already scores higher", () => {
    const thread = { priorityScore: 99, prioritySource: "llm" } as EmailThread;
    applyExplicitUrgencyWithoutAi(thread, "URGENT");
    expect(thread.priorityScore).toBe(99);
    expect(thread.prioritySource).toBe("llm");
  });
});
