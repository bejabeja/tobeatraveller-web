import { describe, expect, it, vi } from 'vitest';
import { SiteVisitsService } from '../../services/siteVisitsService.js';
import { VercelAnalyticsRefusedError } from '../../services/vercelAnalyticsClient.js';

const NOW = new Date('2026-12-30T10:00:00Z');

const ROWS = {
    day: [{ timestamp: '2026-12-30T00:00:00.000Z', pageviews: 90, visitors: 40 }, { timestamp: '2026-12-28T00:00:00.000Z', pageviews: 9, visitors: 5 }],
    referrerHostname: [{ referrerHostname: '', visitors: 12 }, { referrerHostname: 'instagram.com', visitors: 30 }],
    country: [{ country: 'ES', visitors: 45 }],
    deviceType: [{ deviceType: 'mobile', visitors: 45 }],
};

const setup = ({ isConfigured = true, getVisitorsBy = vi.fn(async (dimension) => ROWS[dimension]) } = {}) => {
    const vercelAnalyticsClient = { isConfigured: () => isConfigured, getVisitorsBy };
    const userRepository = { countSignupsByDay: vi.fn().mockResolvedValue([{ day: '2026-12-28', total: 2 }]) };
    return { service: new SiteVisitsService(vercelAnalyticsClient, userRepository), vercelAnalyticsClient, userRepository };
};

describe('SiteVisitsService.getReport()', () => {
    it('puts beside each day its visitors and its new accounts, the latest first and those without any in between', async () => {
        const { service } = setup();

        const { status, days } = await service.getReport(NOW);

        expect(status).toBe('ready');
        expect(days).toEqual([
            { day: '2026-12-30', visitors: 40, signups: 0 },
            { day: '2026-12-29', visitors: 0, signups: 0 },
            { day: '2026-12-28', visitors: 5, signups: 2 },
        ]);
    });

    // Regression: Vercel had counted for two days, and the accounts of 28 were added up beside them.
    it('starts on the first day with visits, as those before were not counted', async () => {
        const { service, userRepository } = setup();
        userRepository.countSignupsByDay.mockResolvedValue([{ day: '2026-12-10', total: 7 }]);

        const { days } = await service.getReport(NOW);

        expect(days.at(-1).day).toBe('2026-12-28');
        expect(days.some(({ signups }) => signups > 0)).toBe(false);
    });

    it('shows every day when there has been no visit at all', async () => {
        const { service } = setup({ getVisitorsBy: vi.fn().mockResolvedValue([]) });

        expect((await service.getReport(NOW)).days).toHaveLength(28);
    });

    it('asks for the same days to Vercel and to the accounts', async () => {
        const { service, vercelAnalyticsClient, userRepository } = setup();

        await service.getReport(NOW);

        expect(vercelAnalyticsClient.getVisitorsBy).toHaveBeenCalledWith('day', { since: '2026-12-03', until: '2026-12-30' });
        expect(userRepository.countSignupsByDay).toHaveBeenCalledWith(new Date('2026-12-03T00:00:00Z'));
    });

    it('gives where they come from by how many, without a name for those who came straight', async () => {
        const { referrers } = await setup().service.getReport(NOW);

        expect(referrers).toEqual([{ name: 'instagram.com', visitors: 30 }, { name: null, visitors: 12 }]);
    });

    it('says the key is missing, without asking Vercel', async () => {
        const { service, vercelAnalyticsClient } = setup({ isConfigured: false });

        expect(await service.getReport(NOW)).toEqual({ status: 'not_configured' });
        expect(vercelAnalyticsClient.getVisitorsBy).not.toHaveBeenCalled();
    });

    it('says that Vercel refuses the key', async () => {
        const { service } = setup({ getVisitorsBy: vi.fn().mockRejectedValue(new VercelAnalyticsRefusedError('403')) });

        expect(await service.getReport(NOW)).toEqual({ status: 'refused' });
    });

    it('fails when Vercel cannot be asked, so that the panel offers to try again', async () => {
        const { service } = setup({ getVisitorsBy: vi.fn().mockRejectedValue(new Error('503')) });

        await expect(service.getReport(NOW)).rejects.toThrow('503');
    });
});
