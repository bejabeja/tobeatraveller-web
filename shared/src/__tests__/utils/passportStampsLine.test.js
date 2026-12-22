import { describe, expect, it } from 'vitest';
import { stampsLine } from '../../utils/passportStampsLine.js';

const t = (key, values) => `${key} ${JSON.stringify(values)}`;

describe('stampsLine', () => {
    it('gives the owner how many of all the stamps they have', () => {
        expect(stampsLine(t, 0, 14, true)).toBe('passport.collected {"earned":0,"total":14}');
    });

    // Regression: a visitor read "2 de 8 sellos" while the owner read "0 de 14 sellos".
    it('gives a visitor only how many stamps there are, without a total', () => {
        expect(stampsLine(t, 2, 8, false)).toBe('passport.stampsCount {"count":2}');
    });
});
