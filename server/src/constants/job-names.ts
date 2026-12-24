export const JOB_NAMES = {
  // Email sync scheduling (cron coordinators)
  SCHEDULE_EMAIL_FETCH_JOBS: "schedule-email-fetch-jobs",
  SCHEDULE_EXTENDED_EMAIL_FETCH_JOBS: "schedule-extended-email-fetch-jobs",
  SCHEDULE_VERIFY_INBOX_STATUS: "schedule-verify-inbox-status",
  SCHEDULE_CONTACT_SYNC_JOBS: "schedule-contact-sync-jobs",

  // Email fetching workers
  FETCH_USER_EMAILS: "fetch-user-emails",
  FETCH_USER_EMAILS_EXTENDED: "fetch-user-emails-extended",
  VERIFY_USER_INBOX_STATUS: "verify-user-inbox-status",

  // Gmail / provider sync
  SYNC_GMAIL: "sync-gmail",
  SYNC_ALL_USERS: "sync-all-users",
  SYNC_ALL_USERS_URGENT: "sync-all-users-urgent",
  QUEUE_USER_SYNCS_URGENT: "queue-user-syncs-urgent",
  SYNC_EMAILS: "sync-emails",

  // Onboarding / history scan
  SCAN_HISTORY: "scan-history",
  SCAN_HISTORY_EMAIL: "scan-history-email",
  ANALYZE_SCAN_RESULTS: "analyze-scan-results",

  // Priority refinement
  REFINE_PRIORITY: "refine-priority",
  REFINE_PRIORITY_BATCH: "refine-priority-batch",
  REFINE_PRIORITY_BACKGROUND: "refine-priority-background",

  // Deterministic category-rule authoring. Enqueued (per candidate email) by the
  // batch priority path after a HIGH-confidence LLM categorisation with no
  // existing rule match, so future emails skip the LLM category step. Very low
  // priority — must never starve live refine/summary processing. The single-email
  // path generates rules inline; this job brings the (dominant) batch path to
  // parity. Idempotent: generateCompositeRuleFromEmail dedups/gates internally.
  GENERATE_CATEGORY_RULE: "generate-category-rule",

  // Immediate LLM category escalation. Enqueued by the local-model promotion
  // path when it applied a confident priority but ABSTAINED on category
  // (categorySource 'local', categoryId null). Instead of passively waiting for
  // a summary job that may never run, this job ensures a thread summary exists
  // (generating one if missing) then runs the cheap category-only
  // `categorise_summary` LLM to give the thread a real category. Idempotent /
  // anti-loop: a no-op once the thread carries a settled category, and it never
  // re-enqueues itself. Very low priority so it never starves live
  // refine/summary processing.
  ESCALATE_CATEGORY: "escalate-category",

  // Summary generation
  GENERATE_SUMMARY: "generate-summary",
  GENERATE_SUMMARY_BACKGROUND: "generate-summary-background",

  // Context analysis
  ANALYZE_CONTEXT: "analyze-context",
  ANALYZE_CONTEXT_BATCH: "analyze-context-batch",
  FINALIZE_CONTEXT_ANALYSIS: "finalize-context-analysis",
  COMPRESS_CONTEXT: "compress-context",
  CONSOLIDATE_CATEGORIES: "consolidate-categories",
  CLEANUP_STUCK_ANALYSES: "cleanup-stuck-analyses",

  // Priority retry / stuck detection
  DETECT_STUCK_PRIORITIES: "detect-stuck-priorities",
  FINALIZE_STALLED_PRIORITY_RUNS: "finalize-stalled-priority-runs",
  MINE_PRIORITY_RULES: "mine-priority-rules",

  // Writing style & learning
  CHECK_WRITING_STYLE_LEARNING: "check-writing-style-learning",
  // Per-user, self-continuing backfill of writing-style examples from the
  // user's historical sent mail. Seeded by context discovery (onboarding /
  // "Analyze") and walks backwards one window per run until the example
  // target is met, so learning the user's voice never sits on the onboarding
  // critical path. Idempotent: every run re-checks the example count first.
  LEARN_WRITING_STYLE_FROM_SENT: "learn-writing-style-from-sent",
  LEARN_FROM_STAR: "learn-from-star",
  // Debounced per-user job (enqueued on reply-send) that batch-extracts
  // common Q&A pairs from the user's recent sent emails.
  LEARN_QA_FROM_SENT: "learn-qa-from-sent",

  // Snooze
  CHECK_EXPIRED_SNOOZES: "check-expired-snoozes",
  SNOOZE_THREAD_PROVIDER_SYNC: "snooze-thread-provider-sync",
  UNSNOOZE_THREAD: "unsnooze-thread",

  // Scheduled emails
  SEND_SCHEDULED_EMAILS: "send-scheduled-emails",

  // Background email sending. The reply and compose endpoints validate,
  // persist an `email_send_attempts` row and enqueue this job, then return
  // immediately — the provider round-trip never sits on the request path. The
  // outcome reaches the user over Pusher. Idempotent: the processor claims the
  // row with a conditional `queued -> sending` update, so a retried job cannot
  // send the same message twice.
  SEND_QUEUED_EMAIL: "send-queued-email",
  // Safety net for the queue above: re-enqueues sends whose job was lost and
  // finalises sends whose worker died mid-provider-call, so a crash can never
  // leave the user believing a message went out.
  SWEEP_STALLED_EMAIL_SENDS: "sweep-stalled-email-sends",

  // Follow-ups
  BULK_SEND_FOLLOW_UPS: "bulk-send-follow-ups",
  GENERATE_FOLLOW_UP_DRAFT: "generate-follow-up-draft",

  // Archive
  ARCHIVE_EMAIL: "archive-email",
  ARCHIVE_EMAIL_PROVIDER_SYNC: "archive-email-provider-sync",

  // Read status: mirrors a USER's read/unread action to the provider. Never
  // queued by sync or triage, so read state learned from the provider is not
  // echoed back.
  READ_STATUS_PROVIDER_SYNC: "read-status-provider-sync",

  // Auto-responder
  AUTO_RESPONDER: "auto-responder",
  // Reply draft from an approved Q&A when a person emails a routine question
  FAQ_DRAFT: "faq-draft",

  // Suggested replies
  GENERATE_SUGGESTED_REPLIES: "generate-suggested-replies",

  // Contact sync
  SYNC_CONTACTS: "sync-contacts",

  // Contact blind-index backfill (admin-triggered, idempotent). Regenerates
  // searchTokens for every user's contacts with NULL/empty tokens, running
  // under each user's KMS key so encrypted PII decrypts correctly (#2030).
  BACKFILL_CONTACT_SEARCH_TOKENS: "backfill-contact-search-tokens",

  // Category-rule categoryId FK backfill (admin-triggered, idempotent). Links
  // each rule to its UserContext by decrypting categoryName under each user's
  // KMS key, since renaming a category used to silently break name-keyed rules.
  BACKFILL_CATEGORY_RULE_IDS: "backfill-category-rule-ids",

  // One-shot repair of `organizations.name` rows encrypted under an owner's
  // per-user KMS key instead of the global key (admin-triggered, idempotent).
  REPAIR_ORGANIZATION_NAMES: "repair-organization-names",

  // Admin-triggered, bounded, idempotent re-categorisation of a user's threads
  // whose category came from a now-removed over-broad deterministic rule
  // (categorySource 'rule'). Re-runs the live category-only pipeline (rules-first
  // else summary LLM) to replace stale rule labels, cleaning the training labels
  // the daily-retrained local model learns from. Very low priority so a bulk
  // cleanup never starves live refine/summary processing. See
  // RuleLabelReCategoriseService.
  RECATEGORISE_RULE_LABELLED_THREADS: "recategorise-rule-labelled-threads",

  // GitHub metadata
  FETCH_GITHUB_METADATA: "fetch-github-metadata",

  // Automated email workflows (#1483)
  EVALUATE_WORKFLOWS: "evaluate-workflows",

  // Auto-archive proposals: a daily sweep fans out one per-user job that mines
  // heavy senders the user ignores into proposed archive rules (never applied
  // without the user's approval). Also enqueued on demand from Settings.
  SCHEDULE_AUTO_ARCHIVE_PROPOSALS: "schedule-auto-archive-proposals",
  MINE_AUTO_ARCHIVE_PROPOSALS: "mine-auto-archive-proposals",

  // Data retention
  CLEANUP_INACTIVE_ACCOUNTS: "cleanup-inactive-accounts",
  CLEANUP_ORPHANED_LOCAL_MODEL_DATA: "cleanup-orphaned-local-model-data",
  PRUNE_OLD_DATA: "prune-old-data",

  // Encryption migration (admin-triggered, idempotent)
  REENCRYPT_USER_DATA: "reencrypt-user-data",
  // Fan-out job that, in the worker, queries users and bulk-inserts per-user
  // REENCRYPT_USER_DATA jobs. Keeps `/start` off the HTTP request path so
  // enqueueing for thousands of users never 504s.
  REENCRYPT_FANOUT_ALL: "reencrypt-fanout-all",
  // Read-only data-at-rest health scan. A job (not a sync endpoint) because the
  // per-column SQL scans large tables (emails, email_threads) and exceeded the
  // ALB idle timeout, leaving the dashboard stuck loading.
  REENCRYPT_HEALTH_SCAN: "reencrypt-health-scan",

  // Audit log archival (SAQ Q52: nightly export of rows older than 90 days to S3 Glacier)
  AUDIT_LOG_ARCHIVE: "audit-log-archive",

  // Bulk email export (#2024): builds a password-protected ZIP of the user's
  // emails off the HTTP request path and uploads it to S3. The synchronous
  // export used to 504 at the 60s ALB idle timeout for large mailboxes.
  EXPORT_EMAILS: "export-emails",

  // Daily cleanup of expired rows from the debug_data table (see
  // DebugCleanupService). Must be registered here so the queue.module.ts boot
  // loop creates it before DebugCleanupService.onModuleInit tries to schedule.
  DEBUG_DATA_CLEANUP: "debug-data-cleanup",

  // Local-model training data feed: a weekly cron that fans out per-user export
  // jobs writing label-rich JSON to the models bucket's training-data/ prefix
  // for the Fargate trainer to consume.
  SCHEDULE_TRAINING_DATA_EXPORT: "schedule-training-data-export",
  EXPORT_TRAINING_DATA: "export-training-data",

  // Daily PostHog business-metrics snapshot (subscribers by tier, MRR and AI
  // cost). See BusinessMetricsProcessor.
  BUSINESS_METRICS_SNAPSHOT: "business-metrics-snapshot",
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];
