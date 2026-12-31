import fs from 'fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertVanRoutes, routeId, updateVanRoutes } from '../../scripts/vanRoutes/insertVanRoutes.js';

const routes = JSON.parse(fs.readFileSync(new URL('../../scripts/vanRoutes/routes.json', import.meta.url), 'utf8'));
const PLACE_CATEGORIES = [
    'transport', 'accommodation', 'activity', 'local_tip', 'nature', 'beach', 'city', 'park',
    'monument', 'camping', 'island', 'sport', 'other',
];

const clientWith = ({ accountExists = true, existingIds = [], failsOn, stopsThere = true } = {}) => ({
    query: vi.fn(async (text, params = []) => {
        if (failsOn && text.includes(failsOn)) throw new Error('database down');
        if (text.startsWith('SELECT id FROM users')) return { rows: accountExists ? [{ id: 'account' }] : [] };
        if (text.startsWith('SELECT 1 FROM itineraries')) return { rows: existingIds.includes(params[0]) ? [{}] : [] };
        if (text.startsWith('SELECT id FROM places')) return { rows: [{ id: 'the-place-there' }] };
        return { rows: [], rowCount: stopsThere ? 1 : 0 };
    }),
});
const sentTo = (client) => client.query.mock.calls.map(([text]) => text);

describe('insertVanRoutes', () => {
    let client;
    beforeEach(() => { client = clientWith(); });

    it('undoes everything when it is only a try', async () => {
        const { added } = await insertVanRoutes(client, routes, { save: false });

        expect(added).toHaveLength(routes.length);
        expect(sentTo(client).at(-1)).toBe('ROLLBACK');
        expect(sentTo(client)).not.toContain('COMMIT');
    });

    it('saves everything at once when it is asked to save', async () => {
        await insertVanRoutes(client, routes, { save: true });

        expect(sentTo(client).filter((text) => text === 'COMMIT')).toHaveLength(1);
        expect(sentTo(client).at(-1)).toBe('COMMIT');
    });

    it('leaves a route that is already there as it is', async () => {
        client = clientWith({ existingIds: routes.map(routeId) });

        const { added, skipped } = await insertVanRoutes(client, routes, { save: true });

        expect(added).toEqual([]);
        expect(skipped).toHaveLength(routes.length);
        expect(sentTo(client).some((text) => text.includes('INSERT'))).toBe(false);
    });

    it('saves nothing when one of the routes fails', async () => {
        client = clientWith({ failsOn: 'INSERT INTO itinerary_place_translations' });

        await expect(insertVanRoutes(client, routes, { save: true })).rejects.toThrow('database down');
        expect(sentTo(client)).not.toContain('COMMIT');
        expect(sentTo(client).at(-1)).toBe('ROLLBACK');
    });

    it('says which official account is missing', async () => {
        client = clientWith({ accountExists: false });

        await expect(insertVanRoutes(client, routes, { save: true })).rejects.toThrow(routes[0].account);
    });

    it('uses the place that is already at that point of the map', async () => {
        await insertVanRoutes(client, routes.slice(0, 1), { save: true });

        const [, params] = client.query.mock.calls.find(([text]) => text.includes('INSERT INTO itinerary_places'));
        expect(params).toContain('the-place-there');
    });
});

describe('updateVanRoutes', () => {
    const existingIds = routes.map(routeId);

    it('undoes everything when it is only a try', async () => {
        const client = clientWith({ existingIds });

        const { updated } = await updateVanRoutes(client, routes, { save: false });

        expect(updated).toHaveLength(routes.length);
        expect(sentTo(client).at(-1)).toBe('ROLLBACK');
        expect(sentTo(client)).not.toContain('COMMIT');
    });

    it('does not add the routes that are not there', async () => {
        const client = clientWith();

        const { updated, skipped } = await updateVanRoutes(client, routes, { save: true });

        expect(updated).toEqual([]);
        expect(skipped).toHaveLength(routes.length);
    });

    it('moves the stop and leaves the place of before untouched', async () => {
        const client = clientWith({ existingIds });

        await updateVanRoutes(client, routes.slice(0, 1), { save: true });

        const [, params] = client.query.mock.calls.find(([text]) => text.includes('UPDATE itinerary_places'));
        expect(params).toContain('the-place-there');
        expect(sentTo(client).some((text) => text.includes('UPDATE places'))).toBe(false);
    });

    it('saves nothing when a stop is no longer there', async () => {
        const client = clientWith({ existingIds, stopsThere: false });

        await expect(updateVanRoutes(client, routes, { save: true })).rejects.toThrow('no longer there');
        expect(sentTo(client)).not.toContain('COMMIT');
    });
});

describe('the routes to add', () => {
    it.each(routes.map((route) => [route.spanish.title, route]))('%s is complete', (_title, route) => {
        const days = [...new Set(route.stops.map((stop) => stop.day))];
        const texts = JSON.stringify(route);

        expect(days).toEqual(Array.from({ length: route.totalDays }, (_, index) => index + 1));
        expect(route.stops.every((stop) => PLACE_CATEGORIES.includes(stop.category))).toBe(true);
        expect(route.stops.every((stop) => stop.spanish.title && stop.spanish.description)).toBe(true);
        expect(Object.values(route.spanish).every(Boolean)).toBe(true);
        expect(route.spanish).toHaveProperty('locationName');
        expect(route.photoCredit.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
        expect(texts).not.toMatch(/\{km\}|\{total\}|—/);
    });

    it('sleeps at a campsite or camper area every night but the last day', () => {
        for (const route of routes) {
            for (let day = 1; day < route.totalDays; day += 1) {
                expect(route.stops.filter((stop) => stop.day === day).at(-1).category).toBe('camping');
            }
        }
    });
});
