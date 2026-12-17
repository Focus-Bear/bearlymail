/** Email-list width as a % of the split-view container. */
export const SPLIT_POSITION_MIN = 20;
export const SPLIT_POSITION_MAX = 80;
// The reading pane (which also hosts the action sidebar) gets the rest, so we bias toward a narrower list.
export const SPLIT_POSITION_DEFAULT = 38;
export const SPLIT_POSITION_KEYBOARD_STEP = 2;
export const SPLIT_POSITION_KEYBOARD_STEP_LARGE = 10;
export const SPLIT_POSITION_STORAGE_KEY = 'bearlymail_split_position';
/** Lets the inbox's Tab handling find the divider that sits between the list and the open email. */
export const SPLIT_DIVIDER_ID = 'inbox-split-divider';
export const ACTION_SIDEBAR_COLLAPSED_WIDTH_PX = 48;
/** Width the email text keeps in a narrow reading pane; the action sidebar shrinks first. */
export const READING_PANE_EMAIL_MIN_WIDTH_PX = 280;
