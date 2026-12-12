/** Server routes for saved drafts (server/src/drafts/drafts.controller.ts). */
export const DRAFTS_ENDPOINT = '/drafts';

/** Compose opens a saved new-message draft from `?draftId=`; must match the server's MCP_DRAFTS.COMPOSE_DRAFT_PARAM. */
export const COMPOSE_DRAFT_ID_PARAM = 'draftId';

/** `kind` of a draft BearlyMail prepared from an approved Q&A; must match the server's REPLY_DRAFT_SOURCES.FAQ. */
export const DRAFT_REASON_KIND_FAQ = 'faq';

/** Turns a 0–1 match confidence into a whole percentage for display. */
export const PERCENT_SCALE = 100;
