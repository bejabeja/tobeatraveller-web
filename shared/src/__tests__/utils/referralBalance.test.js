import { describe, expect, it } from 'vitest';
import { getReferralBalance } from '../../utils/referralBalance.js';

const info = (overrides = {}) => ({ invited: 0, monthsEarned: 0, monthsWaiting: 0, ownReward: null, ...overrides });

describe('getReferralBalance', () => {
    // Regression: the month for joining with an invite was left out of the months earned.
    it('counts every month earned, the one for joining included', () => {
        const balance = getReferralBalance(info({ invited: 2, monthsEarned: 3, ownReward: 'rewarded' }), { betaWording: false });

        expect(balance).toEqual({ visible: true, months: 3, labelKey: 'referral.statsRewarded', noteKey: 'referral.ownRewardIncluded' });
    });

    it('shows the months waiting for the launch during the beta', () => {
        const balance = getReferralBalance(info({ invited: 1, monthsEarned: 0, monthsWaiting: 2, ownReward: 'waiting' }), { betaWording: true });

        expect(balance.months).toBe(2);
        expect(balance.labelKey).toBe('referral.statsWaiting');
    });

    // Regression: whoever had not invited anyone yet never saw the month earned for joining.
    it('shows the balance to someone who joined with an invite and has invited nobody yet', () => {
        const balance = getReferralBalance(info({ ownReward: 'pending' }), { betaWording: true });

        expect(balance.visible).toBe(true);
        expect(balance.noteKey).toBe('referral.ownRewardPending');
    });

    it('hides the balance from someone with no invites at all', () => {
        const balance = getReferralBalance(info(), { betaWording: false });

        expect(balance).toMatchObject({ visible: false, noteKey: null });
    });
});
