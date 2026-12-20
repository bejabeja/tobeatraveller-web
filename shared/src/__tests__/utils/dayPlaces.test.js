import { describe, expect, it } from 'vitest';
import { dayPlacesPreview, daysToFold, FOLD_DAYS_FROM_PLACES, keptPlacesForAI, withKeptPlaces } from '../../utils/dayPlaces.js';

describe('dayPlacesPreview', () => {
    it('shows the first three names and counts the rest', () => {
        expect(dayPlacesPreview(['Sagrada Família', 'Park Güell', 'Montjuïc', 'Born', 'Barceloneta']))
            .toEqual({ names: ['Sagrada Família', 'Park Güell', 'Montjuïc'], moreCount: 2 });
    });

    it('skips places not named yet, but still counts them', () => {
        expect(dayPlacesPreview(['', 'Park Güell', undefined, '  ']))
            .toEqual({ names: ['Park Güell'], moreCount: 3 });
    });

    it('has nothing to show for a day without places', () => {
        expect(dayPlacesPreview([])).toEqual({ names: [], moreCount: 0 });
    });
});

describe('daysToFold', () => {
    it('folds every day but the first once the trip has enough places', () => {
        expect(daysToFold([1, 2, 3], FOLD_DAYS_FROM_PLACES)).toEqual([2, 3]);
    });

    it('folds nothing on a short trip', () => {
        expect(daysToFold([1, 2, 3], FOLD_DAYS_FROM_PLACES - 1)).toEqual([]);
    });

    it('never folds a single day', () => {
        expect(daysToFold([1], 20)).toEqual([]);
    });
});

const place = (name, dayNumber, extra = {}) => ({ dayNumber, infoPlace: { name }, ...extra });

describe('keptPlacesForAI', () => {
    it('tells the AI the name and day of each place already in the plan, leaving out the ones not named yet', () => {
        expect(keptPlacesForAI([place('Lagos de Covadonga', 2), place('  ', 1), place('Ruta del Cares', undefined)]))
            .toEqual([{ name: 'Lagos de Covadonga', dayNumber: 2 }, { name: 'Ruta del Cares', dayNumber: 1 }]);
    });
});

// Regression: asking the AI with places already in the plan threw them away for a whole new route.
describe('withKeptPlaces', () => {
    it('keeps the places of the person as they were, first on their day, and adds the ones the AI made', () => {
        const mine = place('Lagos de Covadonga', 2, { description: 'Mi nota' });

        const route = withKeptPlaces([mine], [place('Cangas de Onís', 1), place('Camping Covadonga', 2), place('Llanes', 3)]);

        expect(route.map(({ infoPlace, dayNumber }) => `${dayNumber}:${infoPlace.name}`))
            .toEqual(['1:Cangas de Onís', '2:Lagos de Covadonga', '2:Camping Covadonga', '3:Llanes']);
        expect(route[1]).toBe(mine);
    });

    it('leaves out a place the AI made again though it was asked not to, written another way', () => {
        const route = withKeptPlaces([place('Lagos de Covadonga', 2)], [place('lagos de covadonga ', 1), place('Llanes', 2)]);

        expect(route.map(({ infoPlace }) => infoPlace.name)).toEqual(['Lagos de Covadonga', 'Llanes']);
    });
});
