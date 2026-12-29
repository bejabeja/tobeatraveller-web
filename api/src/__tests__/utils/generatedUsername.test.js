import { describe, expect, it } from 'vitest';
import { generatedUsername } from '../../utils/generatedUsername.js';

describe('generatedUsername', () => {
    it.each([
        ['José Luis Pérez', /^jose_\d{6}$/],
        ['O\'Brien', /^obrien_\d{6}$/],
        ['Maximilianoalejandroteodoro', /^maximilianoalejandro_\d{6}$/],
    ])('takes the first word of %s, in plain letters', (name, expected) => {
        expect(generatedUsername(name)).toMatch(expected);
    });

    it.each([[undefined], [''], ['李 明'], ['J']])('is neutral when the name (%s) gives nothing to write', (name) => {
        expect(generatedUsername(name)).toMatch(/^viajero_\d{6}$/);
    });
});
