import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('../../repositories/rateLimitRepository.js');
vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import client from '../../db/clientPostgres.js';
import { RateLimitRepository } from '../../repositories/rateLimitRepository.js';

describe('RateLimitRepository', () => {
    const repository = new RateLimitRepository();

    beforeEach(() => client.query.mockReset());

    // Regression: each instance counted on its own, so the real allowance was the limit times the instances.
    it('counts a hit and starts the window again if it expired, in one statement', async () => {
        const resetAt = new Date('2026-12-04T10:00:00Z');
        client.query.mockResolvedValue({ rows: [{ hits: 4, reset_at: resetAt }] });

        const result = await repository.increment('key-hash', 60000);

        expect(client.query).toHaveBeenCalledTimes(1);
        const [sql, params] = client.query.mock.calls[0];
        expect(sql).toMatch(/ON CONFLICT \(key\) DO UPDATE/);
        expect(sql).toMatch(/WHEN rate_limits\.reset_at <= NOW\(\) THEN 1/);
        expect(params).toEqual(['key-hash', 60000]);
        expect(result).toEqual({ totalHits: 4, resetTime: resetAt });
    });

    it('never lets a counter go below zero when a hit is uncounted', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await repository.decrement('key-hash');

        expect(client.query.mock.calls[0][0]).toMatch(/GREATEST\(hits - 1, 0\)/);
    });

    it('deletes only the windows that already ended and says how many', async () => {
        client.query.mockResolvedValue({ rowCount: 7 });

        expect(await repository.deleteExpired()).toBe(7);
        expect(client.query.mock.calls[0][0]).toMatch(/reset_at <= NOW\(\)/);
    });
});
