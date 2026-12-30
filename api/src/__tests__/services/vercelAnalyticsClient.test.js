import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VercelAnalyticsClient, VercelAnalyticsRefusedError } from '../../services/vercelAnalyticsClient.js';

const RANGE = { since: '2026-12-03', until: '2026-12-30' };

describe('VercelAnalyticsClient', () => {
    let fetchMock;

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [{ country: 'ES', visitors: 3 }] }) });
        vi.stubGlobal('fetch', fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('asks for the visitors of the project in those days, with the key in the header and not in the address', async () => {
        const client = new VercelAnalyticsClient({ token: 'secret', projectId: 'prj_1', teamId: 'team_1' });

        expect(await client.getVisitorsBy('country', RANGE)).toEqual([{ country: 'ES', visitors: 3 }]);

        const [address, { headers }] = fetchMock.mock.calls[0];
        expect(Object.fromEntries(new URL(address).searchParams)).toEqual({ projectId: 'prj_1', teamId: 'team_1', by: 'country', limit: '100', since: '2026-12-03', until: '2026-12-30T23:59:59Z' });
        expect(address).not.toContain('secret');
        expect(headers.Authorization).toBe('Bearer secret');
    });

    // Regression: until a day alone, today's visits by country were only those of its first hour.
    it('counts the last day whole', async () => {
        await new VercelAnalyticsClient({ token: 'secret', projectId: 'prj_1' }).getVisitorsBy('country', RANGE);

        expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('until')).toBe('2026-12-30T23:59:59Z');
    });

    it('leaves the team out when there is none', async () => {
        await new VercelAnalyticsClient({ token: 'secret', projectId: 'prj_1' }).getVisitorsBy('day', RANGE);

        expect(new URL(fetchMock.mock.calls[0][0]).searchParams.has('teamId')).toBe(false);
    });

    it.each([{ status: 403, isRefused: true }, { status: 429, isRefused: false }, { status: 503, isRefused: false }])('tells a wrong key from a failure that may pass: $status', async ({ status, isRefused }) => {
        fetchMock.mockResolvedValue({ ok: false, status });

        const error = await new VercelAnalyticsClient({ token: 'secret', projectId: 'prj_1' }).getVisitorsBy('day', RANGE).catch((reason) => reason);

        expect(error.message).toContain(String(status));
        expect(error instanceof VercelAnalyticsRefusedError).toBe(isRefused);
    });

    it('is not configured without the key or the project', () => {
        expect(new VercelAnalyticsClient({ projectId: 'prj_1' }).isConfigured()).toBe(false);
        expect(new VercelAnalyticsClient({ token: 'secret' }).isConfigured()).toBe(false);
        expect(new VercelAnalyticsClient({ token: 'secret', projectId: 'prj_1' }).isConfigured()).toBe(true);
    });
});
