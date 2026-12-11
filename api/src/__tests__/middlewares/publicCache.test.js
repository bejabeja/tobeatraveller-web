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

    // Regression-in-waiting: the CDN would serve the Spanish routes to someone asking in English.
    it('keeps one answer per language for an answer that comes translated', () => {
        const res = { setHeader: vi.fn() };

        publicCache(60, { variesByLanguage: true })({}, res, vi.fn());

        expect(res.setHeader).toHaveBeenCalledWith('Vary', 'Accept-Language');
    });

    // The browser sends its own long Accept-Language: one kept copy for each would ask the database far more.
    it('keeps a single answer for everyone when it does not depend on the language', () => {
        const res = { setHeader: vi.fn() };

        publicCache(60)({}, res, vi.fn());

        expect(res.setHeader).not.toHaveBeenCalledWith('Vary', expect.anything());
    });
});
