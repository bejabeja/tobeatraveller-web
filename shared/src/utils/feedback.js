// Keep in sync with api/src/utils/feedback.js (api/ has no dependency on shared/).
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

export const feedbackMessageError = (message) => {
    const length = message?.trim().length ?? 0;
    if (length < FEEDBACK_MESSAGE_MIN_LENGTH) return 'validation.feedbackTooShort';
    if (length > FEEDBACK_MESSAGE_MAX_LENGTH) return 'validation.tooLong';
    return null;
};
