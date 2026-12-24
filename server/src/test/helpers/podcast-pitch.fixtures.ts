import { MILLISECONDS } from "../../constants/time-constants";

/**
 * A made-up mailbox for learning a recurring REQUEST: the host of a small
 * podcast who gets a guest pitch every week or two, each worded differently
 * (some from booking agencies writing on behalf of a guest), and answers them
 * all with the same sign-up form. All addresses use reserved example domains;
 * none of this is anyone's real mail.
 */

export const PITCH_FIXTURE_USER_EMAIL = "sam@calmfocus.example";
export const PITCH_FIXTURE_FORM_URL = "https://calmfocus.example/guest-form";
export const PITCH_FIXTURE_FAQ = {
  question: "How can I be a guest on your podcast?",
  answer: `Thanks for reaching out. Here's the form to sign up as a guest: ${PITCH_FIXTURE_FORM_URL}`,
};

export const PITCH_FIXTURE_THREADS = {
  RILEY_FOUNDER: "t-pitch-riley",
  AGENCY_MORGAN: "t-pitch-agency-morgan",
  AGENCY_ALEX: "t-pitch-agency-alex",
  NO_QUESTION_JO: "t-pitch-jo",
  EDIT_BILL_ONE_OFF: "t-edit-bill",
  STATEMENT_ONE_OFF: "t-statement",
} as const;

export interface PitchFixtureMessage {
  threadId: string;
  from: string;
  subject: string;
  body: string;
  receivedAt: Date;
}

interface PitchFixtureThread {
  threadId: string;
  dayOffset: number;
  asker: string;
  subject: string;
  question: string;
  reply: string;
}

const REPLY_DELAY_HOURS = 3;
const BASE_TIME = new Date("2026-09-01T09:00:00Z").getTime();

// Weeks apart, as real pitches arrive: no single few-day window holds two.
const THREADS: PitchFixtureThread[] = [
  {
    threadId: PITCH_FIXTURE_THREADS.RILEY_FOUNDER,
    dayOffset: 0,
    asker: "Riley Park <riley@bakery.example>",
    subject: "Guest idea: running a bakery with ADHD",
    question:
      "Hi Sam, I loved your episode on body doubling. I'd love to come on the show and talk about running a bakery with ADHD. Could we have a quick chat to see if it's a fit?",
    reply: `Hi Riley, thanks for reaching out. Here's the form to sign up as a guest: ${PITCH_FIXTURE_FORM_URL} cheers, Sam`,
  },
  {
    threadId: PITCH_FIXTURE_THREADS.AGENCY_MORGAN,
    dayOffset: 16,
    asker: "Guest Bookings <hello@bookings.example>",
    subject: "Podcast guest proposal for Calm Focus",
    question:
      "Dear Sam, I'm reaching out on behalf of Dr Morgan Lee, a psychologist who helps founders with burnout. Would you be open to having her as a guest on Calm Focus?",
    reply: `Does Dr Lee identify as neurodivergent? If so, here's the form to apply: ${PITCH_FIXTURE_FORM_URL} cheers, Sam`,
  },
  {
    threadId: PITCH_FIXTURE_THREADS.AGENCY_ALEX,
    dayOffset: 33,
    asker: "Every Booking Podcasts <alex_kim_podcast@everybooking.example>",
    subject: "Invite Prof Alex Kim to discuss executive function",
    question:
      "Hi Sam, I'm writing on behalf of Prof Alex Kim, a researcher in executive function. Alex could add a clinical perspective to stories like your last guest's. Would you be open to considering Alex for a future episode?",
    reply: `Happy to consider Alex. Could you please fill out the form here? ${PITCH_FIXTURE_FORM_URL} cheers, Sam`,
  },
  {
    // Not phrased as a question at all; the matching reply shows it was a pitch.
    threadId: PITCH_FIXTURE_THREADS.NO_QUESTION_JO,
    dayOffset: 47,
    asker: "Jo Rivera <jo@sleepcoach.example>",
    subject: "Sleep and ADHD episode",
    question:
      "Hi Sam, I coach adults with ADHD on sleep and think your listeners would get a lot out of an episode on it. My media kit is attached.",
    reply: `Hi Jo, thanks! Here's the form to sign up as a guest: ${PITCH_FIXTURE_FORM_URL} cheers, Sam`,
  },
  {
    threadId: PITCH_FIXTURE_THREADS.EDIT_BILL_ONE_OFF,
    dayOffset: 50,
    asker: "Pat Editor <pat@audioedits.example>",
    subject: "October edit",
    question: "Can you confirm you received my bill for the October edit?",
    reply:
      "Yes, got it, thanks. It's been approved and will be paid on Friday with the rest of the batch.",
  },
  {
    // A statement, answered once: a garbage one-off that must never reach the model.
    threadId: PITCH_FIXTURE_THREADS.STATEMENT_ONE_OFF,
    dayOffset: 52,
    asker: "Lee Host <lee@otherpod.example>",
    subject: "Great chatting",
    question: "Great chatting today. The recording is uploaded to our drive.",
    reply:
      "Thanks Lee, really enjoyed it too and I'll share it with my team this week.",
  },
];

function askedAt(thread: PitchFixtureThread): Date {
  return new Date(BASE_TIME + thread.dayOffset * MILLISECONDS.DAY);
}

export function buildPitchInboundMessages(): PitchFixtureMessage[] {
  return THREADS.map((thread) => ({
    threadId: thread.threadId,
    from: thread.asker,
    subject: thread.subject,
    body: thread.question,
    receivedAt: askedAt(thread),
  }));
}

export function buildPitchSentReplies(): PitchFixtureMessage[] {
  return THREADS.map((thread) => ({
    threadId: thread.threadId,
    from: PITCH_FIXTURE_USER_EMAIL,
    subject: `Re: ${thread.subject}`,
    body: thread.reply,
    receivedAt: new Date(
      askedAt(thread).getTime() + REPLY_DELAY_HOURS * MILLISECONDS.HOUR,
    ),
  }));
}

/** A fresh pitch, as it arrives in the inbox (for the draft tests). */
export const NEW_PITCH = {
  from: "renata_example_podcast@everybooking.example",
  fromName: "Every Booking Podcasts",
  subject: "Invite Dr Casey Moore to discuss ADHD care gaps",
  body: "Hi Sam, I'm writing on behalf of Dr Casey Moore, a psychiatrist with a private practice since 2008. Casey could add a clinical perspective on ADHD across life stages. Would you be open to considering Casey for a future episode?",
};
