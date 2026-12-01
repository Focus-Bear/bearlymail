import type { Job } from "pg-boss";

import { Email } from "../database/entities/email.entity";

/** One queued background-summary job, with the email it is for. */
export type SummaryJobEntry = {
  job: Job<unknown>;
  userId: string;
  emailId: string;
  email: Email;
};

export type SummaryLlmCallResult = {
  emailId: string;
  email: Email;
  summary: string | null;
  phishingConfidence: "low" | "medium" | "high" | null;
  phishingReason: string | null;
  /** The analysis gave no phishing verdict, so the stored one is kept. */
  phishingVerdictMissing?: boolean;
  sentimentScore: number | null;
  sentimentExplanation: string | null;
  actionItems: Array<{ description: string; confidence: number }> | null;
  meetingProposal: {
    hasProposal: boolean;
    proposedTime: string | null;
    proposedTimeText: string | null;
    topic: string | null;
    durationMinutes: number | null;
  } | null;
  error: unknown;
  // True when produced by the incremental path, which updates the summary text
  // and runs the phishing check, but doesn't recompute sentiment or category.
  incremental?: boolean;
};
