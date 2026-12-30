import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { UserRepository } from '../../repositories/userRepository.js';

const SINCE = new Date('2026-10-19T12:00:00Z');

describe('UserRepository sign-up counts', () => {
    const repo = new UserRepository();

    beforeEach(() => db.query.mockReset());

    it.each(['countSignupsByCountry', 'countSignupsByUserAgent', 'countSignupsByCampaign'])('%s leaves out the test accounts and counts the recent ones from the date given', async (method) => {
        db.query.mockResolvedValueOnce({ rows: [] });

        await repo[method](SINCE);

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain("role != 'test'");
        expect(query).toContain('FILTER (WHERE created_at >= $1)');
        expect(params).toEqual([SINCE]);
    });

    it('turns the counts into numbers', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ signup_country_code: 'CH', total: '3', recent: '1' }] });

        expect(await repo.countSignupsByCountry(SINCE)).toEqual([{ countryCode: 'CH', total: 3, recent: 1 }]);
    });

    it('gives no country, no browser, no campaign and no terms for an account that has none', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ signup_country_code: null, signup_user_agent: null }] });

        expect(await repo.getSignupMetadata('user-1')).toEqual({
            countryCode: null, userAgent: null, termsAcceptedAt: null, termsVersion: null,
            campaign: { source: null, medium: null, campaign: null },
        });
    });

    it('gives the campaign an account came through', async () => {
        db.query.mockResolvedValueOnce({ rows: [{
            signup_country_code: 'CH', signup_user_agent: 'Mozilla/5.0',
            signup_utm_source: 'instagram', signup_utm_medium: 'paid_social', signup_utm_campaign: 'launch',
        }] });

        expect((await repo.getSignupMetadata('user-1')).campaign)
            .toEqual({ source: 'instagram', medium: 'paid_social', campaign: 'launch' });
    });

    it('counts the sign-ups of each campaign as numbers, the ones that came through none included', async () => {
        db.query.mockResolvedValueOnce({ rows: [
            { signup_utm_source: 'instagram', signup_utm_medium: 'paid_social', signup_utm_campaign: 'launch', total: '5', recent: '4' },
            { signup_utm_source: null, signup_utm_medium: null, signup_utm_campaign: null, total: '2', recent: '0' },
        ] });

        expect(await repo.countSignupsByCampaign(SINCE)).toEqual([
            { source: 'instagram', medium: 'paid_social', campaign: 'launch', total: 5, recent: 4 },
            { source: null, medium: null, campaign: null, total: 2, recent: 0 },
        ]);
    });

    it('counts the sign-ups of each day without the test accounts', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ day: '2026-10-20', total: '4' }] });

        expect(await repo.countSignupsByDay(SINCE)).toEqual([{ day: '2026-10-20', total: 4 }]);

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain("role != 'test'");
        expect(params).toEqual([SINCE]);
    });
});
