import { describe, expect, it } from 'vitest';
import { vanLevelsSchema } from '../../utils/schemasValidation.js';

describe('vanLevelsSchema', () => {
    it('accepts one level on its own, and null to clear one', () => {
        expect(vanLevelsSchema.safeParse({ water: 75 }).success).toBe(true);
        expect(vanLevelsSchema.safeParse({ gas: null }).success).toBe(true);
    });

    it.each([[-1], [101], [50.5], ['50']])('refuses %s as a level', (value) => {
        const result = vanLevelsSchema.safeParse({ battery: value });

        expect(result.success).toBe(false);
    });

    it('refuses a request that gives no level', () => {
        const result = vanLevelsSchema.safeParse({});

        expect(result.error.errors[0].message).toBe('validation.levelsEmpty');
    });

    it('refuses anything that is not a level', () => {
        expect(vanLevelsSchema.safeParse({ water: 50, fridge: 20 }).success).toBe(false);
    });
});
