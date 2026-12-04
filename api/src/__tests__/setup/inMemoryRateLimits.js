import { vi } from 'vitest';

// The limiters count in Postgres in production. Tests that go through them get this
// stand-in; each test that reimports the modules starts from zero counters.
vi.mock('../../repositories/rateLimitRepository.js', () => {
    class RateLimitRepository {
        constructor() {
            this.counters = new Map();
        }

        async increment(key, windowMs) {
            const now = Date.now();
            const current = this.counters.get(key);
            const counter = current && current.resetAt > now ? current : { hits: 0, resetAt: now + windowMs };
            counter.hits += 1;
            this.counters.set(key, counter);
            return { totalHits: counter.hits, resetTime: new Date(counter.resetAt) };
        }

        async decrement(key) {
            const counter = this.counters.get(key);
            if (counter) counter.hits = Math.max(counter.hits - 1, 0);
        }

        async reset(key) {
            this.counters.delete(key);
        }

        async deleteExpired() {
            return 0;
        }
    }
    return { RateLimitRepository };
});
