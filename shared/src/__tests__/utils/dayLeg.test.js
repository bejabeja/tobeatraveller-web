import { describe, expect, it } from 'vitest';
import { dayLeg } from '../../utils/dayLeg.js';

const stop = (name) => ({ place: { name } });

describe('dayLeg', () => {
    it('goes from the first visit to the last, leaving the night out', () => {
        const night = stop('Camping Orbitur');

        expect(dayLeg({ stops: [stop('Sagres'), stop('Aljezur'), stop('Odeceixe'), night], night })).toBe('Sagres → Odeceixe');
    });

    it('names the only visit of the day', () => {
        expect(dayLeg({ stops: [stop('Sagres')], night: undefined })).toBe('Sagres');
    });

    it('names where it sleeps when the day has no visits', () => {
        const night = stop('Camping Orbitur');

        expect(dayLeg({ stops: [night], night })).toBe('Camping Orbitur');
    });
});
