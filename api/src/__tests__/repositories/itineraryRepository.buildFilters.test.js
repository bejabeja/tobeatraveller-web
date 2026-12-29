import { describe, it, expect, vi } from 'vitest';

// Mock the DB client so the module can be imported without a real connection
vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { ItineraryRepository } from '../../repositories/itineraryRepository.js';

describe('ItineraryRepository.buildFilters()', () => {
    const repo = new ItineraryRepository();

    it('always includes the role != test condition by default', () => {
        const { conditions, values } = repo.buildFilters({});

        expect(conditions).toContain("users.role != 'test'");
        expect(values).toHaveLength(0);
    });

    // Blocking someone keeps their trips out of the other person's listings, both ways.
    it('keeps out the trips of whoever is blocked with the viewer, only when there is a viewer', () => {
        const withViewer = repo.buildFilters({ viewerId: 'viewer-1' });
        const withoutViewer = repo.buildFilters({});

        expect(withViewer.values).toEqual(['viewer-1']);
        expect(withViewer.conditions.some(c => c.includes('user_blocks') && c.includes('itineraries.user_id'))).toBe(true);
        expect(withoutViewer.conditions.some(c => c.includes('user_blocks'))).toBe(false);
    });

    it('numbers the viewer placeholder after the other filters', () => {
        const { conditions, values } = repo.buildFilters({ category: 'relax', viewerId: 'viewer-1' });

        expect(values).toEqual(['relax', 'viewer-1']);
        expect(conditions.at(-1)).toContain('$2');
    });

    it('narrows to a season by the month it starts, turned round south of the equator', () => {
        const { conditions, values } = repo.buildFilters({ season: 'winter' });

        expect(values).toEqual([[0, 1, 2]]);
        expect(conditions.at(-1)).toMatch(/MONTH FROM itineraries\.start_date.*latitude < 0 THEN 6.*% 12 = ANY\(\$1::int\[\]\)/);
    });

    it('tells what a route is good for from how many stops of that kind it has', () => {
        const { conditions, values, nextIndex } = repo.buildFilters({ idealFor: 'beaches', country: 'ES' });

        expect(values).toEqual(['ES', ['beach', 'island'], 2]);
        expect(conditions.at(-1)).toMatch(/places\.category = ANY\(\$2::text\[\]\)[\s\S]*>= \$3/);
        expect(nextIndex).toBe(4);
    });

    it('narrows the trips to the country asked for', () => {
        const { conditions, values } = repo.buildFilters({ country: 'PT' });

        expect(conditions).toContain('itineraries.location_country_code = $1');
        expect(values).toEqual(['PT']);
    });

    it('adds category condition when category is not "all"', () => {
        const { conditions, values } = repo.buildFilters({ category: 'adventure' });

        expect(conditions.some(c => c.includes('category'))).toBe(true);
        expect(values).toContain('adventure');
    });

    it('does NOT add category condition when category is "all"', () => {
        const { conditions } = repo.buildFilters({ category: 'all' });

        expect(conditions.some(c => c.includes('category ='))).toBe(false);
    });

    it('adds case-insensitive LIKE condition for destination', () => {
        const { conditions, values } = repo.buildFilters({ destination: 'Tokyo' });

        expect(conditions.some(c => c.includes('LIKE'))).toBe(true);
        expect(values.some(v => v.includes('Tokyo'))).toBe(true);
    });

    it('wraps destination value with % wildcards', () => {
        const { values } = repo.buildFilters({ destination: 'Paris' });
        expect(values).toContain('%Paris%');
    });

    // Regression: "%" or "_" typed in a search box worked as a wildcard, so "%" matched every trip.
    it('searches for "%", "_" and "\\" as the characters typed, not as wildcards', () => {
        const { values } = repo.buildFilters({ destination: '100%_a\\b', search: '50%', query: 'a_b' });

        expect(values).toEqual(expect.arrayContaining(['%100\\%\\_a\\\\b%', '%50\\%%', '%a\\_b%']));
    });

    it('adds a title/description search condition when search is present', () => {
        const { conditions, values } = repo.buildFilters({ search: 'volcano' });

        const searchCondition = conditions.find(c => c.includes('title') && c.includes('description'));
        expect(searchCondition).toBeDefined();
        expect(values).toContain('%volcano%');
    });

    it('does NOT add a search condition when search is absent or empty', () => {
        expect(repo.buildFilters({}).conditions.some(c => c.includes('title'))).toBe(false);
        expect(repo.buildFilters({ search: '' }).conditions.some(c => c.includes('title'))).toBe(false);
    });

    it('reuses a single parameter index for the search OR clause', () => {
        const { conditions, nextIndex } = repo.buildFilters({ search: 'beach' }, 3);

        expect(conditions.some(c => c.includes('$3'))).toBe(true);
        expect(nextIndex).toBe(4);
    });

    it('adds a location/title/description OR condition when query is present', () => {
        const { conditions, values } = repo.buildFilters({ query: 'volcano' });

        const queryCondition = conditions.find(
            c => c.includes('location_name') && c.includes('title') && c.includes('description')
        );
        expect(queryCondition).toBeDefined();
        expect(values).toContain('%volcano%');
    });

    // Regression: "Sevilla" found no trip to "Seville", the name it is saved with.
    it('also finds a trip by the name its destination has for whoever wrote it', () => {
        const fromQuery = repo.buildFilters({ query: 'sevilla' }).conditions.join(' ');
        const fromDestination = repo.buildFilters({ destination: 'sevilla' }).conditions.join(' ');

        expect(fromQuery).toContain('LOWER(location_label)');
        expect(fromDestination).toContain('LOWER(location_label)');
    });

    // Regression: "Lagos de Covadonga" found nothing, though the Spanish site showed that route.
    it('also finds an official route by the title of its translation', () => {
        const fromQuery = repo.buildFilters({ query: 'covadonga' }).conditions.join(' ');
        const fromSearch = repo.buildFilters({ search: 'covadonga' }).conditions.join(' ');

        expect(fromQuery).toMatch(/EXISTS \(\s*SELECT 1 FROM itinerary_translations[\s\S]*itinerary_translations\.title\) LIKE LOWER\(\$1\)/);
        expect(fromSearch).toMatch(/itinerary_translations\.title\) LIKE LOWER\(\$1\)/);
    });

    it('does NOT add a query condition when query is absent or empty', () => {
        expect(repo.buildFilters({}).conditions.some(c => c.includes('location_name'))).toBe(false);
        expect(repo.buildFilters({ query: '' }).conditions.some(c => c.includes('location_name'))).toBe(false);
    });

    it('reuses a single parameter index for the query OR clause', () => {
        const { conditions, nextIndex } = repo.buildFilters({ query: 'beach' }, 3);

        expect(conditions.some(c => c.includes('$3'))).toBe(true);
        expect(nextIndex).toBe(4);
    });

    it('adds budgetMin condition', () => {
        const { conditions, values } = repo.buildFilters({ budgetMin: 500 });

        expect(conditions.some(c => c.includes('>= $'))).toBe(true);
        expect(values).toContain(500);
    });

    it('adds budgetMax condition', () => {
        const { conditions, values } = repo.buildFilters({ budgetMax: 3000 });

        expect(conditions.some(c => c.includes('<= $'))).toBe(true);
        expect(values).toContain(3000);
    });

    it('adds both budget conditions when both are set', () => {
        const { conditions, values } = repo.buildFilters({ budgetMin: 100, budgetMax: 2000 });
        const budgetConditions = conditions.filter(c => c.includes('budget'));

        expect(budgetConditions).toHaveLength(2);
        expect(values).toContain(100);
        expect(values).toContain(2000);
    });

    it('adds durationMin condition', () => {
        const { conditions, values } = repo.buildFilters({ durationMin: 3 });

        expect(conditions.some(c => c.includes('total_days >= $'))).toBe(true);
        expect(values).toContain(3);
    });

    it('adds durationMax condition', () => {
        const { conditions, values } = repo.buildFilters({ durationMax: 14 });

        expect(conditions.some(c => c.includes('total_days <= $'))).toBe(true);
        expect(values).toContain(14);
    });

    it('adds startDateMin condition', () => {
        const { conditions, values } = repo.buildFilters({ startDateMin: '2025-01-01' });

        expect(conditions.some(c => c.includes('start_date') && c.includes('>='))).toBe(true);
        expect(values).toContain('2025-01-01');
    });

    it('adds startDateMax condition', () => {
        const { conditions, values } = repo.buildFilters({ startDateMax: '2025-12-31' });

        expect(conditions.some(c => c.includes('start_date') && c.includes('<='))).toBe(true);
        expect(values).toContain('2025-12-31');
    });

    it('combines multiple filters correctly', () => {
        const { conditions, values } = repo.buildFilters({
            category: 'beach',
            destination: 'Bali',
            budgetMin: 200,
            budgetMax: 1500,
        });

        // Default (role + is_public) + category + destination + budgetMin + budgetMax = 6 conditions
        expect(conditions).toHaveLength(6);
        expect(values).toContain('beach');
        expect(values).toContain('%Bali%');
        expect(values).toContain(200);
        expect(values).toContain(1500);
    });

    it('increments parameter index correctly with indexStart', () => {
        const { conditions, nextIndex } = repo.buildFilters({ category: 'culture' }, 5);

        // Started at 5, category uses $5, so nextIndex should be 6
        expect(conditions.some(c => c.includes('$5'))).toBe(true);
        expect(nextIndex).toBe(6);
    });

    // Regression: a trip with no category was in no filter, not even "other".
    it('counts the trips with no category as other', () => {
        const { conditions, values } = repo.buildFilters({ category: 'other' });

        expect(conditions).toContain('(category = $1 OR category IS NULL)');
        expect(values).toEqual(['other']);
    });

    it('finds only the trips with a category when that one is asked for', () => {
        const { conditions } = repo.buildFilters({ category: 'family' });

        expect(conditions).toContain('(category = $1)');
    });

    it('keeps only the trips slept in a vehicle, of any kind, when asked for them', () => {
        const { conditions, values } = repo.buildFilters({ withVehicle: true });

        expect(conditions).toContain('itineraries.vehicle_type IS NOT NULL');
        expect(values).toHaveLength(0);
    });

    it('does not narrow anything down when those trips are not asked for', () => {
        expect(repo.buildFilters({}).conditions.some(c => c.includes('vehicle_type'))).toBe(false);
        expect(repo.buildFilters({ withVehicle: false }).conditions.some(c => c.includes('vehicle_type'))).toBe(false);
    });
});

describe('ItineraryRepository.findByFilters() order', () => {
    // Regression: "constructor" is not nullish in the lookup, so a function was written into the SQL.
    it.each(['constructor', '__proto__', 'toString'])('uses the default order for the sortBy %s', async (sortBy) => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [] });

        await new ItineraryRepository().findByFilters({ category: 'all', sortBy, page: 1, limit: 10 });

        expect(client.query.mock.calls[0][0]).toContain('ORDER BY created_at DESC');
    });

    it('puts the routes in a vehicle first, then the official accounts, the most liked and the newest, in the featured order', async () => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [] });

        await new ItineraryRepository().findByFilters({ category: 'all', sortBy: 'featured', page: 1, limit: 10 });

        expect(client.query.mock.calls[0][0]).toMatch(
            /ORDER BY \(itineraries\.vehicle_type IS NOT NULL\) DESC, \(users\.role = 'official'\) DESC, likes_count DESC, created_at DESC/
        );
    });

    // Trips that tie (same date, no likes yet) came back in any order, so a page could repeat or skip one.
    it.each(['featured', 'recent', 'liked', 'commented', 'cheapest', 'official', undefined])(
        'breaks ties by id in the %s order, so paging never repeats or skips a trip',
        async (sortBy) => {
            client.query.mockReset();
            client.query.mockResolvedValue({ rows: [] });

            await new ItineraryRepository().findByFilters({ category: 'all', sortBy, page: 2, limit: 10 });

            expect(client.query.mock.calls[0][0]).toMatch(/ORDER BY [^\n]*, itineraries\.id\s+LIMIT/);
        }
    );
});
