import { describe, expect, it } from 'vitest';
import en from '../../locales/en.json';
import es from '../../locales/es.json';
import { keptExperienceDescription } from '../../utils/experienceDescription.js';

const LOCALES = { en, es };
// Enough of i18next for this key: the plural form and the two values.
const t = (key, { count, destination, lng }) => {
    const [section, name] = key.split('.');
    const texts = LOCALES[lng]?.[section] ?? {};
    const text = texts[`${name}_${count === 1 ? 'one' : 'other'}`] ?? '';
    return text.replace('{{count}}', count).replace('{{destination}}', destination);
};

const TRIP = { days: 7, location: { name: 'Asturias' } };

describe('keptExperienceDescription', () => {
    // Regression: saving an official route from the experience editor replaced its description with "7-day trip to Asturias".
    it('keeps a description someone wrote', () => {
        expect(keptExperienceDescription('Green Spain by van, with cider and fishing villages.', TRIP, t))
            .toBe('Green Spain by van, with cider and fishing villages.');
    });

    it('lets the automatic one be written again, in whatever language it was saved', () => {
        expect(keptExperienceDescription('7-day trip to Asturias', TRIP, t)).toBeNull();
        expect(keptExperienceDescription('Viaje de 7 días a Asturias', TRIP, t)).toBeNull();
    });

    it('has nothing to keep when there was no description', () => {
        expect(keptExperienceDescription(null, TRIP, t)).toBeNull();
        expect(keptExperienceDescription('', TRIP, t)).toBeNull();
    });
});
