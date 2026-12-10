import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { getFeedback, sendFeedback } from '../../services/feedback.js';
import { userFacingError } from '../../utils/apiErrorMessages.js';

describe('feedback services', () => {
    beforeEach(() => {
        setApiUrl('http://api.test');
        setTokenStorage({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
        global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    });

    it('sends the message without the spaces around it and leaves out an empty page', async () => {
        await sendFeedback({ kind: 'bug', message: '  The map does not load  ', page: '' });

        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toBe('http://api.test/feedback');
        expect(JSON.parse(options.body)).toEqual({ kind: 'bug', message: 'The map does not load' });
    });

    it('asks for one status of the list, from the given offset', async () => {
        await getFeedback({ status: 'new', limit: 20, offset: 40 });

        expect(global.fetch.mock.calls[0][0]).toBe('http://api.test/feedback?limit=20&offset=40&status=new');
    });

    // Regression: the API's answer had no translation, so the person was told to try again,
    // which failed again until the hour was over.
    it('says the limit is reached, in the person\'s language, when too many were sent', async () => {
        global.fetch.mockResolvedValue({ ok: false, status: 429, json: async () => ({ error: 'Too many feedback messages, please try again later.' }) });
        const t = (key) => `translated:${key}`;

        const error = await sendFeedback({ kind: 'wish', message: 'Offline maps' }).catch((failure) => failure);

        expect(error).toMatchObject({ status: 429 });
        expect(userFacingError(t, error, 'translated:feedback.sendError')).toBe('translated:apiErrors.tooManyFeedback');
    });
});
