import { afterEach, describe, expect, it } from 'vitest';
import { setContentLanguage } from '../../utils/apiConfig.js';
import { locationLine } from '../../utils/locationLine.js';
import { placeName } from '../../utils/placeName.js';

afterEach(() => setContentLanguage(undefined));

describe('placeName', () => {
    // Regression: choosing "Pirineos, España" left "Pyrenees" written in the field.
    it('names a known area, region or country in the language of the reader, whoever saved it', () => {
        expect(placeName({ name: 'Pyrenees', label: 'Pirineos, España' }, 'fr')).toBe('Pyrénées');
        expect(placeName({ name: 'Andalusia', label: 'Andalusia, Spain' }, 'es-ES')).toBe('Andalucía');
        expect(placeName({ name: 'Switzerland' }, 'es')).toBe('Suiza');
    });

    it('names in Catalan the place of an official route, which comes translated into Spanish', () => {
        expect(placeName({ name: 'Andalucía', label: 'Andalucía, España' }, 'ca')).toBe('Andalusia');
        expect(placeName({ name: 'Asturias', label: 'Asturias, España' }, 'ca')).toBe('Astúries');
        expect(placeName({ name: 'Marruecos', label: 'Marruecos' }, 'ca')).toBe('Marroc');
        expect(placeName({ name: 'Andalucía', label: 'Andalucía, España' }, 'es')).toBe('Andalucía');
    });

    it('names any other place as its label does', () => {
        expect(placeName({ name: 'Munich', label: 'Múnich, BY, Alemania' }, 'es')).toBe('Múnich');
        expect(placeName({ name: 'Mazuecos', label: '19114 Mazuecos, España' }, 'es')).toBe('Mazuecos');
    });

    it('gives someone in English the name as it is saved, not the label of whoever wrote it', () => {
        expect(placeName({ name: 'Munich', label: 'Múnich, BY, Alemania' }, 'en')).toBe('Munich');
    });

    it('uses the saved name when there is no label, and nothing when there is no place', () => {
        expect(placeName({ name: 'Camping Els Pins' }, 'es')).toBe('Camping Els Pins');
        expect(placeName(null, 'es')).toBe('');
    });
});

it('writes the place and its country in the language of the app', () => {
    setContentLanguage('es');

    expect(locationLine({ name: 'Seville', country: 'Spain', label: 'Sevilla, AN, España' })).toBe('Sevilla, España');
});
