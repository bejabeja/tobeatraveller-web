import { afterEach, describe, expect, it, vi } from 'vitest';
import { finishAfterResponse } from '../../utils/afterResponse.js';

// Where Vercel leaves what the function can ask of it.
const VERCEL_CONTEXT = Symbol.for('@vercel/request-context');

describe('finishAfterResponse', () => {
    afterEach(() => { delete globalThis[VERCEL_CONTEXT]; });

    // Regression: Vercel could stop the function before an email or a push had been sent.
    it('asks Vercel to wait for the work, without its failure reaching it', async () => {
        const waitUntil = vi.fn();
        globalThis[VERCEL_CONTEXT] = { get: () => ({ waitUntil }) };
        const failure = new Error('email down');

        await expect(finishAfterResponse(Promise.reject(failure))).rejects.toBe(failure);

        await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
    });

    it('gives the result as it is anywhere else', async () => {
        await expect(finishAfterResponse(Promise.resolve('sent'))).resolves.toBe('sent');
    });
});
