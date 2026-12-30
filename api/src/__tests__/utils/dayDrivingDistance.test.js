import { describe, expect, it } from 'vitest';
import { dayDistanceSentence, dayPaths, estimatedRoadKm, roundedKm, withDaysInVisitingOrder, withVisitsAlongOneRoute, withoutFarDetours } from '../../utils/dayDrivingDistance.js';

const stop = (dayNumber, latitude, longitude) => ({ dayNumber, latitude, longitude });

describe('dayPaths', () => {
    it('starts each day where the day before ended, then goes through its stops', () => {
        const night = stop(1, 43.45, -5.0);
        const next = stop(2, 43.9, -5.0);

        const paths = dayPaths([stop(1, 43.0, -5.0), night, next]);

        expect(paths.get(1)).toEqual([stop(1, 43.0, -5.0), night]);
        expect(paths.get(2)).toEqual([night, next]);
    });

    // Regression: a first day with only the night's stop got "Day 1: about 5 km." for a drive never measured.
    it('leaves out a day with a single place, which has no drive to measure', () => {
        const paths = dayPaths([stop(1, 43.0, -5.0), stop(2, 43.9, -5.0)]);

        expect(paths.has(1)).toBe(false);
        expect(paths.get(2)).toEqual([stop(1, 43.0, -5.0), stop(2, 43.9, -5.0)]);
    });

    it('leaves out a day with a stop the map has no coordinates for', () => {
        expect(dayPaths([stop(1, 43.0, -5.0), stop(1, null, -5.0)]).has(1)).toBe(false);
    });
});

describe('estimatedRoadKm', () => {
    // 0.45 degrees of latitude are about 50 km in a straight line, about 65 by road.
    it('estimates a drive as a third longer than the straight line, as roads wind', () => {
        expect(Math.round(estimatedRoadKm([stop(1, 43.0, -5.0), stop(1, 43.45, -5.0)]))).toBe(65);
    });
});

describe('roundedKm', () => {
    it.each([[33.2, 35], [81, 80], [0.4, 5]])('rounds %d km to %d, never below the smallest step', (km, rounded) => {
        expect(roundedKm(km)).toBe(rounded);
    });
});

describe('dayDistanceSentence', () => {
    it.each([
        ['es', 'Día 2: unos 80 km.'],
        ['es-ES', 'Día 2: unos 80 km.'],
        ['fr', 'Jour 2 : environ 80 km.'],
        ['ca', 'Dia 2: uns 80 km.'],
        ['it', 'Giorno 2: circa 80 km.'],
        ['de', 'Tag 2: etwa 80 km.'],
        ['en', 'Day 2: about 80 km.'],
        [undefined, 'Day 2: about 80 km.'],
    ])('writes the day and its km in %s', (language, sentence) => {
        expect(dayDistanceSentence(language, 2, 80)).toBe(sentence);
    });
});

// Regression: a Picos de Europa route went east to La Hermida and El Soplao on day 4 and then back
// west to sleep at Ponga: each day's visits now go from where the van slept, the nearest next.
describe('withDaysInVisitingOrder', () => {
    const place = (title, dayNumber, longitude, category = 'nature') => ({ title, dayNumber, latitude: 43.3, longitude, category });

    it('visits each day nearest first from where the van slept, and keeps the night last', () => {
        const route = [
            place('Cangas de Onís', 1, -5.12),
            place('Camping Cangas', 1, -5.12, 'camping'),
            place('El Soplao', 2, -4.43),
            place('Arenas de Cabrales', 2, -4.82),
            place('La Hermida', 2, -4.61),
            place('Camping La Hermida', 2, -4.61, 'camping'),
        ];

        const titles = withDaysInVisitingOrder(route).map(({ title }) => title);

        expect(titles).toEqual(['Cangas de Onís', 'Camping Cangas', 'Arenas de Cabrales', 'La Hermida', 'El Soplao', 'Camping La Hermida']);
    });

    it('leaves the first day as the model gave it, with no night before to start from', () => {
        const route = [place('El Soplao', 1, -4.43), place('Cangas de Onís', 1, -5.12), place('Camping', 1, -5.1, 'camping')];

        expect(withDaysInVisitingOrder(route).map(({ title }) => title)).toEqual(['El Soplao', 'Cangas de Onís', 'Camping']);
    });

    it('leaves a day as it is when one of its places has no coordinates', () => {
        const route = [
            place('Camping Cangas', 1, -5.12, 'camping'),
            place('El Soplao', 2, -4.43),
            { title: 'Somewhere', dayNumber: 2, latitude: null, longitude: null, category: 'nature' },
        ];

        expect(withDaysInVisitingOrder(route).map(({ title }) => title)).toEqual(['Camping Cangas', 'El Soplao', 'Somewhere']);
    });
});

describe('withVisitsAlongOneRoute', () => {
    const place = (title, dayNumber, longitude, category = 'nature') => ({ title, dayNumber, latitude: 37.6, longitude, category });
    const cartagena = { latitude: 37.6, longitude: -0.98 };

    // Regression: a route along the coast from Cartagena went to Águilas on day 2 and back to La Manga on day 3.
    it('puts the visits in one line from the end nearest the start, each day keeping as many as it had', () => {
        const route = [
            place('La Manga', 1, -0.72),
            place('Camping 1', 1, -0.72, 'camping'),
            place('Águilas', 2, -1.58),
            place('Camping 2', 2, -1.58, 'camping'),
            place('Cabo de Palos', 3, -0.69),
            place('Cartagena', 3, -0.98),
            place('Camping 3', 3, -0.98, 'camping'),
        ];

        const reordered = withVisitsAlongOneRoute(route, cartagena);

        expect(reordered.map(({ title, dayNumber }) => `${dayNumber} ${title}`)).toEqual([
            '1 Cabo de Palos', '1 Camping 1', '2 La Manga', '2 Camping 3', '3 Cartagena', '3 Águilas', '3 Camping 2',
        ]);
    });

    // Regression: a day whose visits moved kept the model's night of that day, at the other end of
    // the route, when no real campsite was found near its new last visit.
    it('gives each day the model\'s night nearest to its new last visit', () => {
        const route = [
            place('La Manga', 1, -0.72),
            place('Camping La Manga', 1, -0.73, 'camping'),
            place('Águilas', 2, -1.58),
            place('Camping Águilas', 2, -1.59, 'camping'),
            place('Cabo de Palos', 3, -0.69),
            place('Camping Cabo de Palos', 3, -0.70, 'camping'),
        ];

        const reordered = withVisitsAlongOneRoute(route, cartagena);

        expect(reordered.map(({ title, dayNumber }) => `${dayNumber} ${title}`)).toEqual([
            '1 Cabo de Palos', '1 Camping Cabo de Palos', '2 La Manga', '2 Camping La Manga', '3 Águilas', '3 Camping Águilas',
        ]);
    });

    it('leaves a route that already goes one way as it came', () => {
        const route = [place('Cartagena', 1, -0.98), place('Mazarrón', 2, -1.25), place('Águilas', 3, -1.58)];

        expect(withVisitsAlongOneRoute(route, cartagena)).toBe(route);
    });

    it('leaves the route as it came when a visit has no coordinates', () => {
        const route = [place('La Manga', 1, -0.72), place('Águilas', 2, -1.58), { title: 'Somewhere', dayNumber: 3, category: 'nature' }];

        expect(withVisitsAlongOneRoute(route, cartagena)).toBe(route);
    });

    // Regression: Somiedo, in the west, was left for after Llanes, in the east: a day of 405 km.
    it('passes by a visit off the coast on the way, instead of leaving it for the end', () => {
        const visit = (title, dayNumber, latitude, longitude) => ({ title, dayNumber, latitude, longitude, category: 'nature' });
        const route = [
            visit('Luarca', 1, 43.55, -6.38), visit('Cudillero', 1, 43.56, -6.15),
            visit('Oviedo', 2, 43.36, -5.84), visit('Gijón', 2, 43.54, -5.66),
            visit('Llanes', 3, 43.42, -4.75), visit('Somiedo', 3, 43.1, -6.25),
        ];

        const titles = withVisitsAlongOneRoute(route, { latitude: 43.55, longitude: -6.5 }).map(({ title }) => title);

        expect(titles.at(-1)).toBe('Llanes');
        expect(titles.indexOf('Somiedo')).toBeLessThan(titles.indexOf('Oviedo'));
    });
});

describe('withoutFarDetours', () => {
    const visit = (title, dayNumber, longitude, latitude = 43.4) => ({ title, dayNumber, latitude, longitude, category: 'nature' });
    const titlesOf = (places) => places.map(({ title }) => title);
    const withADetour = [visit('Llanes', 1, -4.75), visit('Ribadesella', 1, -5.06), visit('León', 1, -5.57, 42.2), visit('Gijón', 2, -5.66)];

    it('leaves out the visit that makes a day too long', () => {
        expect(titlesOf(withoutFarDetours(withADetour))).toEqual(['Llanes', 'Ribadesella', 'Gijón']);
    });

    it('keeps it when the traveler asked for it', () => {
        expect(withoutFarDetours(withADetour, ({ title }) => title === 'León')).toEqual(withADetour);
    });

    it('keeps it when it is all the day has', () => {
        const route = [visit('Llanes', 1, -4.75), visit('León', 2, -5.57, 42.2), visit('Gijón', 3, -5.66)];

        expect(withoutFarDetours(route)).toEqual(route);
    });

    it('keeps the visits of a long day that goes straight on, where leaving one out saves nothing', () => {
        const route = [visit('Llanes', 1, -4.75), visit('Gijón', 2, -5.66), visit('Ribadeo', 2, -7.04), visit('A Coruña', 3, -8.4)];

        expect(withoutFarDetours(route)).toEqual(route);
    });
});
