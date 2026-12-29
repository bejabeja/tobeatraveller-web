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

    it('estimates the km of a day from where the day before ended', () => {
        const [, second] = tripDays([LA_MANGA, CAMPSITE, AGUILAS]);

        expect(second.km).toBeGreaterThan(50);
        expect(second.km).toBeLessThan(75);
    });

    it('gives no km for a day with a stop without coordinates', () => {
        expect(tripDays([LA_MANGA, place('Cala', 1, null, null)])[0].km).toBeNull();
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
