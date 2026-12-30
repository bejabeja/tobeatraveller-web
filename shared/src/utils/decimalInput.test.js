import { describe, expect, it } from 'vitest';
import { parseGroupedInput } from './decimalInput.js';

describe('parseGroupedInput', () => {
    it.each(['1200', '1.200', '1,200', '1 200'])('reads "%s" as 1200', (text) => {
        expect(parseGroupedInput(text)).toBe(1200);
    });

    it('reads several groups, decimals and nothing', () => {
        expect(parseGroupedInput('12.345.678')).toBe(12345678);
        expect(parseGroupedInput('12,5')).toBe(12.5);
        expect(parseGroupedInput('')).toBeNull();
    });
});
