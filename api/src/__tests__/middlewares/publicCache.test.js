import { describe, expect, it, vi } from 'vitest';
import { publicCache } from '../../middlewares/publicCache.js';

describe('publicCache()', () => {
    it('lets the CDN keep the answer for the given time and serve a stale one meanwhile', () => {
        const res = { setHeader: vi.fn() };
        const next = vi.fn();

        publicCache(60)({}, res, next);

        expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
        expect(next).toHaveBeenCalledWith();
    });
});
