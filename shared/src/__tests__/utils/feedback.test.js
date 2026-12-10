import { describe, expect, it } from 'vitest';
import { FEEDBACK_MESSAGE_MAX_LENGTH, feedbackMessageError } from '../../utils/feedback.js';

describe('feedbackMessageError', () => {
    it('asks for a few words when there are only spaces around a letter', () => {
        expect(feedbackMessageError('   a   ')).toBe('validation.feedbackTooShort');
    });

    it('asks for a few words when there is nothing yet', () => {
        expect(feedbackMessageError(undefined)).toBe('validation.feedbackTooShort');
    });

    it('says when the message is longer than the limit', () => {
        expect(feedbackMessageError('a'.repeat(FEEDBACK_MESSAGE_MAX_LENGTH + 1))).toBe('validation.tooLong');
    });

    it('accepts a short sentence', () => {
        expect(feedbackMessageError('Offline maps')).toBeNull();
    });
});
