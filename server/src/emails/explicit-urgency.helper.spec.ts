import { EmailThread } from "../database/entities/email-thread.entity";
import {
  applyExplicitUrgencyWithoutAi,
  detectExplicitUrgency,
  EXPLICIT_URGENCY_SCORE,
  raiseOverLimitExplicitUrgency,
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
  it("flags the #560 report as strong (prefers the outage over the urgency word)", () => {
    expect(
      detectExplicitUrgency(
        email(
          "URGENT-SERVER IS DOWN",
          "Hi Davina, The server is down, need help URGENTLY. Thanks, Kim",
        ),
      ),
    ).toEqual({ phrase: "SERVER IS DOWN", strong: true });
  });

  it.each([
    [
      "Quick question",
      "Our website went down an hour ago",
      "website went down",
    ],
    ["Status", "We have an outage in the EU region", "outage"],
    ["Re: deploy", "production is offline since 9am", "production is offline"],
  ])(
    "flags reports of something broken as strong: %s / %s",
    (subject, body, phrase) => {
      expect(detectExplicitUrgency(email(subject, body))).toEqual({
        phrase,
        strong: true,
      });
    },
  );

  it.each([
    ["Need this ASAP", "", "ASAP"],
    ["URGENT: verify your account", "Click here to confirm", "URGENT"],
    ["Help", "This is an emergency, please call me", "emergency"],
    ["URGENTE: servidor caído", "", "URGENTE"],
  ])("flags urgency words as weak: %s / %s", (subject, body, phrase) => {
    expect(detectExplicitUrgency(email(subject, body))).toEqual({
      phrase,
      strong: false,
    });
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

  it.each([
    ["Server down - need your help today", "server down"],
    ["URGENT - production server down, need help now", "server down"],
    ["Website down!", "Website down"],
    ["Is the API down?", "API down"],
    ["Prod down", "Prod down"],
  ])(
    "flags a verbless outage report as strong (#577): %s",
    (subject, phrase) => {
      expect(detectExplicitUrgency(email(subject))).toEqual({
        phrase: expect.stringMatching(new RegExp(phrase, "i")),
        strong: true,
      });
    },
  );

  it.each([
    "Read your email offline anytime",
    "Work on the app offline",
    "Prices on our website down 20% this week",
    "Sales system down 5% this quarter",
    "We'll bring the server down at 2am Sunday for the upgrade",
    "The site down time report is attached",
  ])("does not read an everyday phrase as an outage: %s", (subject) => {
    expect(detectExplicitUrgency(email(subject))).toBeNull();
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

describe("raiseOverLimitExplicitUrgency", () => {
  it("raises a report of something broken without looking up the sender", async () => {
    const thread = { priorityScore: 0 } as EmailThread;
    const isSenderKnown = jest.fn().mockResolvedValue(false);

    const phrase = await raiseOverLimitExplicitUrgency(
      thread,
      email("Help", "The server is down"),
      isSenderKnown,
    );

    expect(phrase).toBe("server is down");
    expect(thread.priorityScore).toBe(EXPLICIT_URGENCY_SCORE);
    expect(isSenderKnown).not.toHaveBeenCalled();
  });

  it("leaves an urgency word from an unknown sender alone (a scam staple)", async () => {
    const thread = { priorityScore: 0 } as EmailThread;

    const phrase = await raiseOverLimitExplicitUrgency(
      thread,
      email("URGENT: verify your account", "Confirm your password here"),
      jest.fn().mockResolvedValue(false),
    );

    expect(phrase).toBeUndefined();
    expect(thread.priorityScore).toBe(0);
  });

  it("raises an urgency word from a known sender", async () => {
    const thread = { priorityScore: 0 } as EmailThread;

    const phrase = await raiseOverLimitExplicitUrgency(
      thread,
      email("Need the contract ASAP"),
      jest.fn().mockResolvedValue(true),
    );

    expect(phrase).toBe("ASAP");
    expect(thread.priorityScore).toBe(EXPLICIT_URGENCY_SCORE);
  });

  it("does nothing when the email isn't urgent", async () => {
    const thread = { priorityScore: 0 } as EmailThread;
    const isSenderKnown = jest.fn().mockResolvedValue(true);

    expect(
      await raiseOverLimitExplicitUrgency(
        thread,
        email("Lunch on Friday?"),
        isSenderKnown,
      ),
    ).toBeUndefined();
    expect(isSenderKnown).not.toHaveBeenCalled();
  });
});
