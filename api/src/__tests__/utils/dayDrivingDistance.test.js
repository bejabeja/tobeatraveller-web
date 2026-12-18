import { describe, expect, it } from 'vitest';
import { dayDistanceSentence, dayPaths, estimatedRoadKm, roundedKm } from '../../utils/dayDrivingDistance.js';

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
        ['it', 'Giorno 2: circa 80 km.'],
        ['de', 'Tag 2: etwa 80 km.'],
        ['en', 'Day 2: about 80 km.'],
        [undefined, 'Day 2: about 80 km.'],
    ])('writes the day and its km in %s', (language, sentence) => {
        expect(dayDistanceSentence(language, 2, 80)).toBe(sentence);
    });
});
