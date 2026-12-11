/**
 * Constants for LLM operation types used for token usage tracking.
 * Each operation represents a distinct use case for LLM calls.
 */

// Legacy mega-prompt context analysis. Retired in favour of
// `discover_user_context`; the constant stays so historic token-usage rows keep
// their admin label.
export const LLM_OP_ANALYZE_EMAIL_PATTERNS = "analyze_email_patterns";

// Slim context discovery (onboarding / "Analyze"): initial category set + VIPs
// from a sample of recent thread stubs, on Nova Micro with Gemini escalation.
export const LLM_OP_DISCOVER_USER_CONTEXT = "discover_user_context";

// Email summarization
export const LLM_OP_SUMMARIZE_EMAIL = "summarize_email";

// Structured single-email summary (summary + sentiment + action items +
// meeting proposal). Phishing moved to the dedicated `check_phishing_only`
// call; the id keeps its historical name so token-usage history stays intact.
export const LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING =
  "summarize_email_with_phishing_check";

// Email summarization (batch)
export const LLM_OP_SUMMARIZE_EMAIL_BATCH = "summarize_email_batch";

// Tone checking for replies
export const LLM_OP_CHECK_TONE = "check_tone";

// Extract meeting/call date references from an outbound draft (pre-send calendar check)
export const LLM_OP_EXTRACT_MEETING_REFERENCES = "extract_meeting_references";

// Action item extraction
export const LLM_OP_EXTRACT_ACTION_ITEMS = "extract_action_items";

// Suggested actions detection
export const LLM_OP_SUGGEST_ACTIONS = "suggest_actions";

// Reply draft generation (single reply)
export const LLM_OP_GENERATE_REPLY = "generate_reply";

// Multiple reply options generation
export const LLM_OP_GENERATE_REPLY_OPTIONS = "generate_reply_options";

// Meeting response generation
export const LLM_OP_GENERATE_MEETING_REPLY = "generate_meeting_reply";

// Follow-up email generation
export const LLM_OP_GENERATE_FOLLOW_UP = "generate_follow_up";

// Priority override analysis
export const LLM_OP_ANALYZE_OVERRIDE_REASON = "analyze_override_reason";

// Q&A extraction from emails
export const LLM_OP_EXTRACT_QANDA = "extract_qanda";

// Search relevance explanation (single)
export const LLM_OP_SEARCH_RELEVANCE = "search_relevance";

// Search relevance explanation (batch)
export const LLM_OP_SEARCH_RELEVANCE_BATCH = "search_relevance_batch";

// Priority calculation/analysis
export const LLM_OP_ANALYZE_PRIORITY = "analyze_priority";

// Priority calculation/analysis (batch)
export const LLM_OP_ANALYZE_PRIORITY_BATCH = "analyze_priority_batch";

// Auto-responder: email classification
export const LLM_OP_CLASSIFY_EMAIL = "classify_email_type";

// Auto-responder: Q&A answer generation
export const LLM_OP_GENERATE_QA_ANSWER = "generate_qa_answer";
export const LLM_OP_MATCH_FAQ_FOR_DRAFT = "match_faq_for_draft";

// Auto-responder: opt-out detection
export const LLM_OP_DETECT_OPT_OUT = "detect_opt_out";

// Auto-responder: check custom exclusion rules
export const LLM_OP_CHECK_CUSTOM_EXCLUSION_RULES =
  "check_custom_exclusion_rules";

// Name redaction for privacy
export const LLM_OP_REDACT_NAMES = "redact_names";

// Validate and clean writing style examples
export const LLM_OP_VALIDATE_WRITING_EXAMPLE = "validate_writing_example";

// Tone check dispute evaluation
export const LLM_OP_DISPUTE_TONE_CHECK = "dispute_tone_check";

// Email category consolidation
export const LLM_OP_CONSOLIDATE_CATEGORIES = "consolidate_categories";

// Family-scoped de-duplication of existing categories (manual "Consolidate" button)
export const LLM_OP_MERGE_DUPLICATE_CATEGORIES = "merge_duplicate_categories";

// Generate new categories from "Other" emails
export const LLM_OP_GENERATE_CATEGORIES_FROM_OTHER =
  "generate_categories_from_other";

// Identify custom labels for category generation
export const LLM_OP_IDENTIFY_CUSTOM_LABELS = "identify_custom_labels";

// Incremental priority check (assesses if full recalc needed)
export const LLM_OP_INCREMENTAL_PRIORITY_CHECK = "incremental_priority_check";

// Incremental summary update (updates summary with new message)
export const LLM_OP_INCREMENTAL_SUMMARY = "incremental_summary";

// CRM: Contact type classification
export const LLM_OP_CLASSIFY_CONTACT_TYPE = "classify_contact_type";

// Context compression
export const LLM_OP_COMPRESS_CONTEXT = "compress_context";

// Dedicated phishing check, run alongside every summary (its verdict wins over the summary prompt's own phishing field)
export const LLM_OP_CHECK_PHISHING_ONLY = "check_phishing_only";
export const LLM_OP_CONFIRM_PHISHING = "confirm_phishing";

// Workflows: evaluate natural-language condition against an email
export const LLM_OP_EVALUATE_WORKFLOW_CONDITION = "evaluate_workflow_condition";

// Workflows: resolve {{ai:...}} template variables from email context
export const LLM_OP_RESOLVE_WORKFLOW_VARIABLES = "resolve_workflow_variables";

// Booking meeting title generation from agenda
export const LLM_OP_GENERATE_BOOKING_TITLE = "generate_booking_title";

// Category shortlisting: pre-filter full category list to top-N candidates (cheap model)
export const LLM_OP_CATEGORY_SHORTLIST = "category_shortlist";

// Category shortlisting via embedding similarity (replaces the chat-model shortlist)
export const LLM_OP_CATEGORY_EMBEDDING = "category_embedding";

// Suggest generic composite category rules from email samples
export const LLM_OP_SUGGEST_CATEGORY_RULES = "suggest_category_rules";

// Incremental re-categorisation of a thread from its updated summary
export const LLM_OP_CATEGORISE_SUMMARY = "categorise_summary";
// Sampled background re-check of an accepted Jev categorisation by the LLM
// fallback; kept apart so the audit's cost shows on its own dashboard row.
export const LLM_OP_CATEGORISE_SUMMARY_JEV_AUDIT =
  "categorise_summary_jev_audit";
export const LLM_OP_SUGGEST_PROTO_CATEGORY = "suggest_proto_category";
// Sampled background re-check of an accepted Jev decision (priority scores,
// incremental priority) by the LLM fallback; its own dashboard row, like the
// categorisation audit.
export const LLM_OP_JEV_DECISION_AUDIT = "jev_decision_audit";

// Derive not-contains exclusions for an auto-rule from real false positives
export const LLM_OP_DERIVE_RULE_EXCLUSIONS = "derive_rule_exclusions";

// Assess whether a draft composite rule adds value over existing same-category rules
export const LLM_OP_ASSESS_CATEGORY_RULE_VALUE = "assess_category_rule_value";

// Batch priority triage: lightweight check if category/priority needs reanalysis (cheap model)
export const LLM_OP_BATCH_PRIORITY_TRIAGE = "batch_priority_triage";

// Detect whether an email proposes a specific meeting time and extract details
export const LLM_OP_DETECT_MEETING_PROPOSAL = "detect_meeting_proposal";

// Check whether two category names are duplicates (Levenshtein near-match confirmation)
export const LLM_OP_CHECK_CATEGORY_DUPLICATE = "check_category_duplicate";

// Strong-model sanity review of an auto-generated composite category rule before it is persisted
export const LLM_OP_SANITY_CHECK_CATEGORY_RULE = "sanity_check_category_rule";

// Sender context: pick which MCP tool + arg looks up a person by email
export const LLM_OP_DERIVE_MCP_SENDER_TOOL = "derive_mcp_sender_tool";

// Ask AI: free-form question answering grounded in the open email/thread
export const LLM_OP_ASK_AI_EMAIL = "ask_ai_email";

// Ask AI (agentic): tool-using assistant that can search the user's emails and
// call connected MCP tools (e.g. Google Drive) to answer a question
export const LLM_OP_ASK_AI_AGENT = "ask_ai_agent";

// Triage distraction tax: verify the spoken confession phrase to unlock lower-priority emails
export const LLM_OP_VERIFY_DISTRACTION_PHRASE = "verify_distraction_phrase";

// Search: rank matched emails by relevance to the query
export const LLM_OP_SEARCH_RANKING = "search_ranking";

// Search: suggest broader queries when a search finds nothing
export const LLM_OP_SEARCH_ALTERNATIVE_QUERIES = "search_alternative_queries";

// Search: convert a natural-language query to provider search syntax
export const LLM_OP_SEARCH_QUERY_CONVERSION = "search_query_conversion";

// Follow-ups: clean up a follow-up draft to match the user's tone
export const LLM_OP_REVIEW_FOLLOW_UP_DRAFT = "review_follow_up_draft";

// Triage suggestions: suggest a star count / archive for an email
export const LLM_OP_SUGGEST_TRIAGE_ACTION = "suggest_triage_action";

// Summarisation rules: pick which custom summarisation rule an email matches
export const LLM_OP_MATCH_SUMMARIZATION_RULE = "match_summarization_rule";

// Generic/unknown operation (fallback)
export const LLM_OP_UNKNOWN = "unknown";

/**
 * Type for all valid LLM operation values
 */
export type LLMOperation =
  | typeof LLM_OP_EVALUATE_WORKFLOW_CONDITION
  | typeof LLM_OP_RESOLVE_WORKFLOW_VARIABLES
  | typeof LLM_OP_ANALYZE_EMAIL_PATTERNS
  | typeof LLM_OP_DISCOVER_USER_CONTEXT
  | typeof LLM_OP_SUMMARIZE_EMAIL
  | typeof LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING
  | typeof LLM_OP_SUMMARIZE_EMAIL_BATCH
  | typeof LLM_OP_CHECK_TONE
  | typeof LLM_OP_EXTRACT_MEETING_REFERENCES
  | typeof LLM_OP_EXTRACT_ACTION_ITEMS
  | typeof LLM_OP_SUGGEST_ACTIONS
  | typeof LLM_OP_GENERATE_REPLY
  | typeof LLM_OP_GENERATE_REPLY_OPTIONS
  | typeof LLM_OP_GENERATE_MEETING_REPLY
  | typeof LLM_OP_GENERATE_FOLLOW_UP
  | typeof LLM_OP_ANALYZE_OVERRIDE_REASON
  | typeof LLM_OP_EXTRACT_QANDA
  | typeof LLM_OP_SEARCH_RELEVANCE
  | typeof LLM_OP_SEARCH_RELEVANCE_BATCH
  | typeof LLM_OP_ANALYZE_PRIORITY
  | typeof LLM_OP_ANALYZE_PRIORITY_BATCH
  | typeof LLM_OP_CLASSIFY_EMAIL
  | typeof LLM_OP_GENERATE_QA_ANSWER
  | typeof LLM_OP_MATCH_FAQ_FOR_DRAFT
  | typeof LLM_OP_DETECT_OPT_OUT
  | typeof LLM_OP_CHECK_CUSTOM_EXCLUSION_RULES
  | typeof LLM_OP_REDACT_NAMES
  | typeof LLM_OP_VALIDATE_WRITING_EXAMPLE
  | typeof LLM_OP_DISPUTE_TONE_CHECK
  | typeof LLM_OP_CONSOLIDATE_CATEGORIES
  | typeof LLM_OP_MERGE_DUPLICATE_CATEGORIES
  | typeof LLM_OP_GENERATE_CATEGORIES_FROM_OTHER
  | typeof LLM_OP_IDENTIFY_CUSTOM_LABELS
  | typeof LLM_OP_INCREMENTAL_PRIORITY_CHECK
  | typeof LLM_OP_INCREMENTAL_SUMMARY
  | typeof LLM_OP_CLASSIFY_CONTACT_TYPE
  | typeof LLM_OP_COMPRESS_CONTEXT
  | typeof LLM_OP_CHECK_PHISHING_ONLY
  | typeof LLM_OP_CONFIRM_PHISHING
  | typeof LLM_OP_GENERATE_BOOKING_TITLE
  | typeof LLM_OP_CATEGORY_SHORTLIST
  | typeof LLM_OP_CATEGORY_EMBEDDING
  | typeof LLM_OP_SUGGEST_CATEGORY_RULES
  | typeof LLM_OP_SUGGEST_PROTO_CATEGORY
  | typeof LLM_OP_CATEGORISE_SUMMARY
  | typeof LLM_OP_CATEGORISE_SUMMARY_JEV_AUDIT
  | typeof LLM_OP_JEV_DECISION_AUDIT
  | typeof LLM_OP_DERIVE_RULE_EXCLUSIONS
  | typeof LLM_OP_ASSESS_CATEGORY_RULE_VALUE
  | typeof LLM_OP_BATCH_PRIORITY_TRIAGE
  | typeof LLM_OP_DETECT_MEETING_PROPOSAL
  | typeof LLM_OP_CHECK_CATEGORY_DUPLICATE
  | typeof LLM_OP_SANITY_CHECK_CATEGORY_RULE
  | typeof LLM_OP_DERIVE_MCP_SENDER_TOOL
  | typeof LLM_OP_ASK_AI_EMAIL
  | typeof LLM_OP_ASK_AI_AGENT
  | typeof LLM_OP_VERIFY_DISTRACTION_PHRASE
  | typeof LLM_OP_SEARCH_RANKING
  | typeof LLM_OP_SEARCH_ALTERNATIVE_QUERIES
  | typeof LLM_OP_SEARCH_QUERY_CONVERSION
  | typeof LLM_OP_REVIEW_FOLLOW_UP_DRAFT
  | typeof LLM_OP_SUGGEST_TRIAGE_ACTION
  | typeof LLM_OP_MATCH_SUMMARIZATION_RULE
  | typeof LLM_OP_UNKNOWN;

/**
 * Human-readable labels for operations (used in admin UI)
 */
export const LLM_OPERATION_LABELS: Record<LLMOperation, string> = {
  [LLM_OP_EVALUATE_WORKFLOW_CONDITION]: "Evaluate Workflow Condition",
  [LLM_OP_RESOLVE_WORKFLOW_VARIABLES]: "Resolve Workflow Variables",
  [LLM_OP_ANALYZE_EMAIL_PATTERNS]: "Analyze Email Patterns (legacy)",
  [LLM_OP_DISCOVER_USER_CONTEXT]: "Discover User Context",
  [LLM_OP_SUMMARIZE_EMAIL]: "Summarize Email",
  [LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING]:
    "Summarize Email (structured: sentiment, actions, meeting)",
  [LLM_OP_SUMMARIZE_EMAIL_BATCH]: "Summarize Email (Batch)",
  [LLM_OP_CHECK_TONE]: "Check Tone",
  [LLM_OP_EXTRACT_MEETING_REFERENCES]: "Extract Meeting Date References",
  [LLM_OP_EXTRACT_ACTION_ITEMS]: "Extract Action Items",
  [LLM_OP_SUGGEST_ACTIONS]: "Suggest Actions",
  [LLM_OP_GENERATE_REPLY]: "Generate Reply",
  [LLM_OP_GENERATE_REPLY_OPTIONS]: "Generate Reply Options",
  [LLM_OP_GENERATE_MEETING_REPLY]: "Generate Meeting Reply",
  [LLM_OP_GENERATE_FOLLOW_UP]: "Generate Follow-up",
  [LLM_OP_ANALYZE_OVERRIDE_REASON]: "Analyze Override Reason",
  [LLM_OP_EXTRACT_QANDA]: "Extract Q&A",
  [LLM_OP_SEARCH_RELEVANCE]: "Search Relevance",
  [LLM_OP_SEARCH_RELEVANCE_BATCH]: "Search Relevance (Batch)",
  [LLM_OP_ANALYZE_PRIORITY]: "Analyze Priority",
  [LLM_OP_ANALYZE_PRIORITY_BATCH]: "Analyze Priority (Batch)",
  [LLM_OP_CLASSIFY_EMAIL]: "Classify Email Type",
  [LLM_OP_GENERATE_QA_ANSWER]: "Generate Q&A Answer",
  [LLM_OP_MATCH_FAQ_FOR_DRAFT]: "Match Email to Q&A for Draft",
  [LLM_OP_DETECT_OPT_OUT]: "Detect Opt-Out",
  [LLM_OP_CHECK_CUSTOM_EXCLUSION_RULES]: "Check Custom Exclusion Rules",
  [LLM_OP_REDACT_NAMES]: "Redact Names",
  [LLM_OP_VALIDATE_WRITING_EXAMPLE]: "Validate Writing Example",
  [LLM_OP_DISPUTE_TONE_CHECK]: "Dispute Tone Check",
  [LLM_OP_CONSOLIDATE_CATEGORIES]: "Consolidate Categories",
  [LLM_OP_MERGE_DUPLICATE_CATEGORIES]: "Merge Duplicate Categories",
  [LLM_OP_GENERATE_CATEGORIES_FROM_OTHER]: "Generate Categories from Other",
  [LLM_OP_IDENTIFY_CUSTOM_LABELS]: "Identify Custom Labels",
  [LLM_OP_INCREMENTAL_PRIORITY_CHECK]: "Incremental Priority Check",
  [LLM_OP_INCREMENTAL_SUMMARY]: "Incremental Summary Update",
  [LLM_OP_CLASSIFY_CONTACT_TYPE]: "Classify Contact Type",
  [LLM_OP_COMPRESS_CONTEXT]: "Compress Context",
  [LLM_OP_CHECK_PHISHING_ONLY]: "Check Phishing Only",
  [LLM_OP_CONFIRM_PHISHING]: "Confirm Phishing (second opinion)",
  [LLM_OP_GENERATE_BOOKING_TITLE]: "Generate Booking Title",
  [LLM_OP_CATEGORY_SHORTLIST]: "Category Shortlist",
  [LLM_OP_CATEGORY_EMBEDDING]: "Category Embedding",
  [LLM_OP_SUGGEST_CATEGORY_RULES]: "Suggest Category Rules",
  [LLM_OP_SUGGEST_PROTO_CATEGORY]: "Suggest New Category",
  [LLM_OP_CATEGORISE_SUMMARY]: "Categorise From Summary",
  [LLM_OP_CATEGORISE_SUMMARY_JEV_AUDIT]:
    "Categorise From Summary (Jev accuracy audit)",
  [LLM_OP_JEV_DECISION_AUDIT]: "Jev Decision (accuracy audit)",
  [LLM_OP_DERIVE_RULE_EXCLUSIONS]: "Derive Rule Exclusions",
  [LLM_OP_ASSESS_CATEGORY_RULE_VALUE]: "Assess Category Rule Value",
  [LLM_OP_BATCH_PRIORITY_TRIAGE]: "Batch Priority Triage",
  [LLM_OP_DETECT_MEETING_PROPOSAL]: "Detect Meeting Proposal",
  [LLM_OP_CHECK_CATEGORY_DUPLICATE]: "Check Category Duplicate",
  [LLM_OP_SANITY_CHECK_CATEGORY_RULE]: "Sanity Check Category Rule",
  [LLM_OP_DERIVE_MCP_SENDER_TOOL]: "Derive MCP Sender Tool",
  [LLM_OP_ASK_AI_EMAIL]: "Ask AI (Email Assistant)",
  [LLM_OP_ASK_AI_AGENT]: "Ask AI (Agentic Assistant)",
  [LLM_OP_VERIFY_DISTRACTION_PHRASE]: "Verify Distraction Phrase",
  [LLM_OP_SEARCH_RANKING]: "Search Ranking",
  [LLM_OP_SEARCH_ALTERNATIVE_QUERIES]: "Search Alternative Queries",
  [LLM_OP_SEARCH_QUERY_CONVERSION]: "Search Query Conversion",
  [LLM_OP_REVIEW_FOLLOW_UP_DRAFT]: "Review Follow-up Draft",
  [LLM_OP_SUGGEST_TRIAGE_ACTION]: "Suggest Triage Action",
  [LLM_OP_MATCH_SUMMARIZATION_RULE]: "Match Summarization Rule",
  [LLM_OP_UNKNOWN]: "Unknown Operation",
};

/**
 * Admin-facing label for a stored operation id. token_usages can hold ids that
 * predate (or were renamed out of) LLM_OPERATION_LABELS, so unknown ids fall
 * back to the raw value rather than being hidden.
 */
export function getOperationLabel(operation: string): string {
  return (
    (LLM_OPERATION_LABELS as Record<string, string>)[operation] ?? operation
  );
}
