import { describe, expect, it } from 'vitest';
import { tripDays, tripTotalKm } from '../../utils/tripDays.js';

const place = (name, dayNumber, latitude, longitude, extra = {}) => ({ name, dayNumber, latitude, longitude, category: 'beach', ...extra });
const LA_MANGA = place('La Manga', 1, '37.64', '-0.71');
const CAMPSITE = place('Camping El Portús', 1, '37.58', '-1.07', { category: 'camping' });
const AGUILAS = place('Águilas', 2, '37.40', '-1.58');

describe('tripDays', () => {
    it('groups the places by day, in order, each with its position in the whole trip', () => {
        const days = tripDays([AGUILAS, LA_MANGA, CAMPSITE]);

        expect(days.map(({ day }) => day)).toEqual([1, 2]);
        expect(days[0].stops.map(({ index }) => index)).toEqual([1, 2]);
    });

    it('says where the day sleeps only when its last place is a campsite', () => {
        const [first, second] = tripDays([LA_MANGA, CAMPSITE, AGUILAS]);

        expect(first.night.place.name).toBe('Camping El Portús');
        expect(second.night).toBeNull();
    });

    it('takes the km the API measured by road over its own estimate', () => {
        const measured = { ...CAMPSITE, description: 'Junto a la playa. Día 1: unos 85 km.' };

        expect(tripDays([LA_MANGA, measured])[0].km).toBe(85);
    });

    // Regression: only "unos 85 km." was read, so the summary of an official route gave far fewer km
    // than its own text, guessed in a straight line.
    it.each([
        ['Área junto al río. Día 1: unos 90 km desde Sevilla.', 90],
        ['Día 1: unos 120 km, cruzando el puente de Hardanger.', 120],
        ['Day 1: about 60 km there and back.', 60],
        ['Jour 1 : environ 75 km par le col.', 75],
        ['Día 1: el sendero de las cascadas, y después unos 260 km de vuelta a Melbourne.', 260],
    ])('takes the km of the day from "%s"', (description, km) => {
        expect(tripDays([LA_MANGA, { ...CAMPSITE, description }])[0].km).toBe(km);
    });

    it('takes the km of the last day from a stop where nobody sleeps', () => {
        const beach = { ...AGUILAS, description: 'Día 2: unos 110 km.' };

        expect(tripDays([LA_MANGA, CAMPSITE, beach])[1].km).toBe(110);
    });

    it('does not take the length of a walk, or the km of another day, for the drive', () => {
        const walk = { ...CAMPSITE, description: 'Un paseo de unos 900 km. Día 3: unos 800 km.' };

        expect(tripDays([LA_MANGA, walk])[0].km).toBeLessThan(100);
    });

    it('estimates the km of a day from where the day before ended', () => {
        const [, second] = tripDays([LA_MANGA, CAMPSITE, AGUILAS]);

        expect(second.km).toBeGreaterThan(50);
        expect(second.km).toBeLessThan(75);
    });

    it('gives no km for a day with a stop without coordinates', () => {
        expect(tripDays([LA_MANGA, place('Cala', 1, null, null)])[0].km).toBeNull();
    });

    // Regression: a stop typed by hand is saved at 0,0, and the trip said it was thousands of km long.
    it('gives no km for a day with a stop saved at 0,0', () => {
        const days = tripDays([LA_MANGA, place('Cala', 1, '0.000000', '0.000000'), CAMPSITE]);

        expect(days[0].km).toBeNull();
        expect(tripTotalKm(days)).toBeNull();
    });

    it('puts places without a day on the first', () => {
        expect(tripDays([{ name: 'Faro' }])[0].day).toBe(1);
    });

    it('has no days without places', () => {
        expect(tripDays()).toEqual([]);
    });
});

describe('tripTotalKm', () => {
    it('adds up the days', () => {
        const days = tripDays([LA_MANGA, CAMPSITE, AGUILAS]);

        expect(tripTotalKm(days)).toBe(days[0].km + days[1].km);
    });

    it('counts a first day with a single stop as no drive', () => {
        const days = tripDays([LA_MANGA, AGUILAS]);

        expect(tripTotalKm(days)).toBe(days[1].km);
    });

    it('says nothing when a day is unknown, instead of a total that leaves it out', () => {
        expect(tripTotalKm(tripDays([LA_MANGA, CAMPSITE, place('Cala', 2, null, null)]))).toBeNull();
    });
});
