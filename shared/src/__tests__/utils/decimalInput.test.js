import { describe, expect, it } from 'vitest';
import { decimalPlaceholder, parseDecimalInput } from '../../utils/decimalInput.js';

describe('parseDecimalInput', () => {
    // Regression: "120,50" from a Spanish phone keyboard read as no number, and the budget was lost.
    it('reads a decimal comma as a decimal point', () => {
        expect(parseDecimalInput('120,50')).toBe(120.5);
        expect(parseDecimalInput(' 7.25 ')).toBe(7.25);
    });

    it('gives null for an empty field and NaN for text that is not a number', () => {
        expect(parseDecimalInput('')).toBeNull();
        expect(parseDecimalInput(undefined)).toBeNull();
        expect(parseDecimalInput('12€')).toBeNaN();
    });
});

describe('decimalPlaceholder', () => {
    // Regression: the amount field showed "0.00" in Spanish.
    it('writes the hint with the decimal mark of the language', () => {
        expect(decimalPlaceholder('es', 2)).toBe('0,00');
        expect(decimalPlaceholder('en', 2)).toBe('0.00');
        expect(decimalPlaceholder('es', 3)).toBe('0,000');
    });
});
