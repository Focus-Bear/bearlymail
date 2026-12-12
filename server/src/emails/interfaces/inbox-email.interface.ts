import type { AiDecisionProvider } from "../../constants/ai-decision-provider.constants";
import type { ReplyDraftReason } from "../../constants/domain-types";
import type { PriorityScoreSource } from "../../constants/priority-rule.constants";
import type { UnsubscribeMethod } from "../../constants/unsubscribe.constants";
import { Email } from "../../database/entities/email.entity";
import { OpenTrackingSummary } from "../../email-tracking/email-tracking.types";
import type { WorkItemSummary } from "../../work-items/work-item.types";
import { CategorizationSourceKind } from "../category-source.helper";

/**
 * Represents an email row returned by runInboxQuery — a joined projection
 * of the `emails` table and its parent `email_threads` row.
 * Thread-level fields are flattened onto the object rather than
 * being nested under a `.thread` relation.
 */
export interface InboxEmail extends Email {
  // Thread-level fields flattened from email_threads
  starCount: number;
  isArchived: boolean;
  urgencyScore: number | null;
  priorityScore: number | null;
  priorityExplanation: Record<string, unknown> | null;
  isProcessingPriority: boolean;
  /** The auto-responder saved a reply draft here that the user hasn't sent, edited or discarded yet. */
  hasAutoResponseDraft?: boolean;
  /** Why that draft was prepared, when BearlyMail recorded a reason. */
  autoDraftReason?: ReplyDraftReason | null;
  /**
   * True when the user chose "I still need to take action" on their last reply,
   * pinning the thread to Action mode even though they sent the last message.
   * Keeps the Action↔Follow-Up split from dropping the thread into Follow-Up.
   */
  keepInAction: boolean;
  /**
   * Opaque fingerprint of the PR/issue/task this thread's tool notifications
   * are about; threads sharing it are one work item and render as one card.
   */
  workItemKey?: string | null;
  /**
   * The work item's rolling history across all its notifications ("opened →
   * 3 comments → merged"); null when the thread is not a tool notification.
   */
  workItemSummary?: WorkItemSummary | null;
  /**
   * When a GitHub notification in the thread mentioned the user's own GitHub
   * account (not their own or an AI agent's comment); null once archived.
   */
  githubMentionedAt?: Date | null;
  githubMetadata: unknown;
  threadUpdatedAt: Date;
  category: string | null;
  categoryExplanation: string | null;
  categoryId: string | null;
  /**
   * True while the thread has no category yet and categorisation is still
   * running — the client shows it under "AI deciding category" instead of Other.
   */
  isCategoryPending: boolean;
  /** Which process assigned the category, for the everyday "Categorised by" line. */
  categorizationSource: CategorizationSourceKind | null;
  /** AI engine behind an "ai" categorizationSource (e.g. "gemini", "jev"); null otherwise or when unknown. */
  categorizationProvider: AiDecisionProvider | null;
  /** How priorityScore was set ("llm" / "rule" / "local"), for the "Priority scored by" line. */
  prioritySource: PriorityScoreSource | null;
  /** AI engine behind an "llm" prioritySource; null otherwise or when unknown. */
  priorityProvider: AiDecisionProvider | null;
  /** Proto-category the thread was bucketed under, so the client can promote it by ID. */
  protoCategoryId: string | null;
  protoCategoryName: string | null;
  protoCategoryDescription: string | null;
  /** How the user can unsubscribe from this email; null when it offers no way. */
  unsubscribeMethod: UnsubscribeMethod | null;
  // Correspondent fields from lateral join
  correspondentEmail: string | null;
  correspondentName: string | null;
  // Follow-up metadata (populated by EmailFollowUpService)
  lastTheirReplyAt?: string;
  lastMyReplyAt?: string;
  /** ISO timestamp of when this thread's follow-up becomes due */
  followUpDueAt?: string;
  /** Opens of the user's latest tracked message in the thread (Follow-Up mode). */
  openTracking?: OpenTrackingSummary;
}
