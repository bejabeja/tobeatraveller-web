import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { ReferralRepository } from '../../repositories/referralRepository.js';

describe('ReferralRepository.findReadyToRewardReferredUserIds', () => {
    const repo = new ReferralRepository();

    beforeEach(() => db.query.mockReset());

    // Regression: the daily settlement rewarded invites whose only trip was private, which the
    // reward given when the trip is created never does.
    it('asks only for pending invites whose invited person confirmed their email and has a public trip', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ referred_user_id: 'u1' }, { referred_user_id: 'u2' }] });

        const ids = await repo.findReadyToRewardReferredUserIds(200);

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain("r.status = 'pending'");
        expect(query).toContain('email_verified_at IS NOT NULL');
        expect(query).toContain('i.is_public = true');
        expect(query).toContain('ORDER BY r.created_at');
        expect(params).toEqual([200]);
        expect(ids).toEqual(['u1', 'u2']);
    });
});

describe('ReferralRepository.countRewardedInvitedInMonthOf', () => {
    const repo = new ReferralRepository();

    beforeEach(() => db.query.mockReset());

    it('counts only the paid invites of that referrer made in the calendar month of the given invite', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ total: 7 }] });

        const total = await repo.countRewardedInvitedInMonthOf('referrer-1', '2026-08-20T10:00:00.000Z');

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain("created_at >= date_trunc('month', $3::timestamptz)");
        expect(query).toContain("created_at < date_trunc('month', $3::timestamptz) + INTERVAL '1 month'");
        expect(params).toEqual(['referrer-1', 'rewarded', '2026-08-20T10:00:00.000Z']);
        expect(total).toBe(7);
    });
});
