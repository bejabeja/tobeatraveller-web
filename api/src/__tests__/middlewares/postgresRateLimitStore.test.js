import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PostgresRateLimitStore } from '../../middlewares/postgresRateLimitStore.js';

vi.mock('../../utils/logger.js', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

describe('PostgresRateLimitStore', () => {
    let repository;

    beforeEach(() => {
        repository = {
            increment: vi.fn().mockResolvedValue({ totalHits: 2, resetTime: new Date() }),
            decrement: vi.fn(),
            reset: vi.fn(),
        };
    });

    const storeFor = (prefix) => {
        const store = new PostgresRateLimitStore(prefix, repository);
        store.init({ windowMs: 60000 });
        return store;
    };

    // Regression-in-waiting: an IP or an email is personal data and must not be kept as such.
    it('stores a hash of the key, never the IP or the email', async () => {
        await storeFor('login').increment('ana@example.com');

        const [storedKey, windowMs] = repository.increment.mock.calls[0];
        expect(storedKey).toMatch(/^[0-9a-f]{64}$/);
        expect(storedKey).not.toContain('ana');
        expect(windowMs).toBe(60000);
    });

    it('keeps the counters of two limiters apart when they use the same key', async () => {
        await storeFor('login').increment('1.2.3.4');
        await storeFor('signup').increment('1.2.3.4');

        expect(repository.increment.mock.calls[0][0]).not.toBe(repository.increment.mock.calls[1][0]);
    });

    it('lets the request through, counted as the first, when the database fails', async () => {
        repository.increment.mockRejectedValue(new Error('connection lost'));

        const result = await storeFor('login').increment('1.2.3.4');

        expect(result.totalHits).toBe(1);
        expect(result.resetTime.getTime()).toBeGreaterThan(Date.now());
    });

    it('does not fail the request when uncounting or resetting fails', async () => {
        repository.decrement.mockRejectedValue(new Error('down'));
        repository.reset.mockRejectedValue(new Error('down'));
        const store = storeFor('login');

        await expect(store.decrement('k')).resolves.toBeUndefined();
        await expect(store.resetKey('k')).resolves.toBeUndefined();
    });
});
