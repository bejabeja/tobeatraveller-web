import { describe, it, expect, vi } from 'vitest';
import { corsMiddleware } from '../../middlewares/cors.js';

const ACCEPTED_ORIGIN = 'https://tobeatraveller.com';

const runCors = (origin) => new Promise((resolve) => {
    const req = { method: 'GET', headers: origin ? { origin } : {} };
    const res = { setHeader: vi.fn(), getHeader: vi.fn(), end: vi.fn() };
    corsMiddleware({ acceptedOrigins: [ACCEPTED_ORIGIN] })(req, res, (error) => resolve({ error, res }));
});

describe('corsMiddleware', () => {
    it('lets the app\'s own site through, with its credentials', async () => {
        const { error, res } = await runCors(ACCEPTED_ORIGIN);

        expect(error).toBeUndefined();
        expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', ACCEPTED_ORIGIN);
    });

    it('lets through a request with no origin, such as the mobile app or a server', async () => {
        const { error } = await runCors(undefined);

        expect(error).toBeUndefined();
    });

    // Regression: another site's request was refused as a 500, a server failure, for every bot that tried.
    it('refuses another site\'s request as forbidden, not as a server failure', async () => {
        const { error } = await runCors('https://evil.example');

        expect(error.statusCode).toBe(403);
    });
});
