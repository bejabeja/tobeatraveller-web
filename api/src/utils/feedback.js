// Keep in sync with shared/src/utils/feedback.js (api/ has no dependency on shared/).
export const FEEDBACK_KINDS = Object.freeze({
    BUG: 'bug',
    WISH: 'wish',
    DISLIKE: 'dislike',
    OTHER: 'other',
});

export const FEEDBACK_STATUSES = Object.freeze({
    NEW: 'new',
    SEEN: 'seen',
    DONE: 'done',
});

export const FEEDBACK_MESSAGE_MIN_LENGTH = 3;
export const FEEDBACK_MESSAGE_MAX_LENGTH = 1000;
export const FEEDBACK_PAGE_MAX_LENGTH = 200;

// Long enough to see whether something keeps coming back; past that it is deleted.
export const FEEDBACK_RETENTION_MONTHS = 24;
