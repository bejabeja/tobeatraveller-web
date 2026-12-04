import client from '../db/clientPostgres.js';

export class RateLimitRepository {
    // One statement, so concurrent requests on different instances never lose a hit.
    // An expired window is started again in the same step.
    async increment(key, windowMs) {
        const result = await client.query(
            `INSERT INTO rate_limits (key, hits, reset_at)
             VALUES ($1, 1, NOW() + $2 * INTERVAL '1 millisecond')
             ON CONFLICT (key) DO UPDATE SET
                 hits = CASE WHEN rate_limits.reset_at <= NOW() THEN 1 ELSE rate_limits.hits + 1 END,
                 reset_at = CASE WHEN rate_limits.reset_at <= NOW()
                     THEN NOW() + $2 * INTERVAL '1 millisecond' ELSE rate_limits.reset_at END
             RETURNING hits, reset_at`,
            [key, windowMs]
        );
        const row = result.rows[0];
        return { totalHits: row.hits, resetTime: new Date(row.reset_at) };
    }

    async decrement(key) {
        await client.query('UPDATE rate_limits SET hits = GREATEST(hits - 1, 0) WHERE key = $1', [key]);
    }

    async reset(key) {
        await client.query('DELETE FROM rate_limits WHERE key = $1', [key]);
    }

    async deleteExpired() {
        const result = await client.query('DELETE FROM rate_limits WHERE reset_at <= NOW()');
        return result.rowCount;
    }
}
