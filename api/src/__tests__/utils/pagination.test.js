import { describe, expect, it } from 'vitest';
import { MAX_PAGE_NUMBER, pageNumberFrom } from '../../utils/pagination.js';

describe('pageNumberFrom()', () => {
    it('starts at the first page when the request gives none or garbage', () => {
        expect(pageNumberFrom(undefined)).toBe(1);
        expect(pageNumberFrom('abc')).toBe(1);
    });

    // Regression: a negative page became a negative OFFSET and Postgres answered 500.
    it('never goes below the first page', () => {
        expect(pageNumberFrom('-5')).toBe(1);
        expect(pageNumberFrom('0')).toBe(1);
    });

    // Regression: a huge page overflowed the OFFSET and answered 500.
    it('never goes past the ceiling', () => {
        expect(pageNumberFrom('99999999999999999999')).toBe(MAX_PAGE_NUMBER);
    });

    it('keeps a normal page', () => {
        expect(pageNumberFrom('7')).toBe(7);
    });
});
