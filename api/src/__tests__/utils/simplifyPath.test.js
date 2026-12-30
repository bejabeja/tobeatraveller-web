import { describe, expect, it } from 'vitest';
import { simplifyPath } from '../../utils/simplifyPath.js';

describe('simplifyPath()', () => {
    it('keeps the ends and the bends, and leaves out the points on a straight stretch', () => {
        expect(simplifyPath([[43, -5], [43.1, -5], [43.2, -5], [43.2, -4.9], [43.2, -4.8]])).toEqual([[43, -5], [43.2, -5], [43.2, -4.8]]);
    });

    it('rounds to about a metre', () => {
        expect(simplifyPath([[43.123456789, -5.987654321], [44, -5]])).toEqual([[43.12346, -5.98765], [44, -5]]);
    });

    it('takes a long drive and one with no points', () => {
        const zigzag = Array.from({ length: 2000 }, (_, index) => [40 + index * 0.001, index % 2 ? -5 : -5.01]);

        expect(simplifyPath(zigzag)).toHaveLength(2000);
        expect(simplifyPath([])).toEqual([]);
    });
});
