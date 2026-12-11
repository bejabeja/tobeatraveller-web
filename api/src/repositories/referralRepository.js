import { v4 as uuidv4 } from 'uuid';
import db from '../db/clientPostgres.js';
import { REFERRAL_STATUS } from '../utils/referralStatuses.js';

// The bar an invite has to clear to be paid, the same as the live reward: the invited person
// (users u) confirmed their email and has a public trip.
const MEETS_REWARD_BAR = `u.email_verified_at IS NOT NULL
               AND EXISTS (SELECT 1 FROM itineraries i WHERE i.user_id = r.referred_user_id AND i.is_public = true)`;

const mapRow = (row) => ({
    id: row.id,
    referrerId: row.referrer_id,
    referredUserId: row.referred_user_id,
    status: row.status,
    createdAt: row.created_at,
    rewardedAt: row.rewarded_at,
});

export class ReferralRepository {
    // ON CONFLICT DO NOTHING on referred_user_id (unique): a user can only
    // ever be linked to the referrer whose link they signed up with first.
    async createPending(referrerId, referredUserId) {
        await db.query(
            `INSERT INTO referrals (id, referrer_id, referred_user_id, status)
             VALUES ($1, $2, $3, 'pending')
             ON CONFLICT (referred_user_id) DO NOTHING`,
            [uuidv4(), referrerId, referredUserId]
        );
    }

    async findPendingByReferredUserId(referredUserId) {
        const result = await db.query(
            `SELECT * FROM referrals WHERE referred_user_id = $1 AND status = 'pending'`,
            [referredUserId]
        );
        return result.rows.length ? mapRow(result.rows[0]) : null;
    }

    // Pending invites that only wait for the reward to exist: they already cleared the bar.
    // The rest are paid by the event that completes them.
    async findReadyToRewardReferredUserIds(limit) {
        const result = await db.query(
            `SELECT r.referred_user_id
             FROM referrals r
             JOIN users u ON u.id = r.referred_user_id
             WHERE r.status = 'pending'
               AND ${MEETS_REWARD_BAR}
             ORDER BY r.created_at
             LIMIT $1`,
            [limit]
        );
        return result.rows.map(row => row.referred_user_id);
    }

    // The invites of a referrer made in the same calendar month as `invitedAt` that already paid them.
    async countRewardedInvitedInMonthOf(referrerId, invitedAt) {
        const result = await db.query(
            `SELECT COUNT(*)::int AS total
             FROM referrals
             WHERE referrer_id = $1 AND status = $2
               AND created_at >= date_trunc('month', $3::timestamptz)
               AND created_at < date_trunc('month', $3::timestamptz) + INTERVAL '1 month'`,
            [referrerId, REFERRAL_STATUS.REWARDED, invitedAt]
        );
        return result.rows[0].total;
    }

    // 'capped': the friend was rewarded but the referrer had reached the monthly limit, so
    // their list must not claim a reward they never got.
    // One statement that only takes a referral still pending: of two requests rewarding the
    // same one at the same time, only one gets true and pays it.
    async markRewarded(id, { referrerCapped = false } = {}) {
        const result = await db.query(
            `UPDATE referrals SET status = $2, rewarded_at = NOW() WHERE id = $1 AND status = $3 RETURNING id`,
            [id, referrerCapped ? REFERRAL_STATUS.CAPPED : REFERRAL_STATUS.REWARDED, REFERRAL_STATUS.PENDING]
        );
        return result.rowCount > 0;
    }

    async markPending(id) {
        await db.query(`UPDATE referrals SET status = $2, rewarded_at = NULL WHERE id = $1`, [id, REFERRAL_STATUS.PENDING]);
    }

    async getInvitesByReferrerId(referrerId) {
        const result = await db.query(
            `SELECT r.id, r.status, r.created_at, r.rewarded_at,
                    date_trunc('month', r.created_at) AS invite_month,
                    (${MEETS_REWARD_BAR}) AS meets_reward_bar,
                    u.id AS referred_user_id, u.username, u.avatar_url
             FROM referrals r
             JOIN users u ON u.id = r.referred_user_id
             WHERE r.referrer_id = $1
             ORDER BY r.created_at DESC`,
            [referrerId]
        );
        return result.rows.map(row => ({
            id: row.id,
            status: row.status,
            createdAt: row.created_at,
            rewardedAt: row.rewarded_at,
            inviteMonth: row.invite_month,
            meetsRewardBar: row.meets_reward_bar,
            referredUser: { id: row.referred_user_id, username: row.username, avatarUrl: row.avatar_url },
        }));
    }

    // The invite this person joined with, if any: it pays them a month too.
    async findInviteOfReferredUser(referredUserId) {
        const result = await db.query(
            `SELECT r.status, (${MEETS_REWARD_BAR}) AS meets_reward_bar
             FROM referrals r
             JOIN users u ON u.id = r.referred_user_id
             WHERE r.referred_user_id = $1`,
            [referredUserId]
        );
        const row = result.rows[0];
        return row ? { status: row.status, meetsRewardBar: row.meets_reward_bar } : null;
    }

    async getStats(referrerId) {
        const result = await db.query(
            `SELECT
                 COUNT(*) AS invited,
                 COUNT(*) FILTER (WHERE status = 'rewarded') AS rewarded
             FROM referrals WHERE referrer_id = $1`,
            [referrerId]
        );
        const row = result.rows[0];
        return { invited: parseInt(row.invited, 10), rewarded: parseInt(row.rewarded, 10) };
    }

    async getPlatformStats() {
        const result = await db.query(
            `SELECT
                 COUNT(*) AS total_referrals,
                 COUNT(*) FILTER (WHERE status = 'rewarded') AS total_rewarded
             FROM referrals`
        );
        const row = result.rows[0];
        return {
            totalReferrals: parseInt(row.total_referrals, 10),
            totalRewarded: parseInt(row.total_rewarded, 10),
        };
    }

    async getTopReferrers(limit) {
        const result = await db.query(
            `SELECT u.id AS referrer_id, u.username, u.avatar_url,
                    COUNT(*) AS invited,
                    COUNT(*) FILTER (WHERE r.status = 'rewarded') AS rewarded
             FROM referrals r
             JOIN users u ON u.id = r.referrer_id
             GROUP BY u.id, u.username, u.avatar_url
             ORDER BY rewarded DESC, invited DESC
             LIMIT $1`,
            [limit]
        );
        return result.rows.map(row => ({
            referrer: { id: row.referrer_id, username: row.username, avatarUrl: row.avatar_url },
            invited: parseInt(row.invited, 10),
            rewarded: parseInt(row.rewarded, 10),
        }));
    }
}
