import { describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));

import client from '../../db/clientPostgres.js';
import { ItineraryRepository } from '../../repositories/itineraryRepository.js';
import { itineraryFiltersQuerySchema } from '../../utils/schemasValidation.js';

describe('ItineraryRepository.getCountries()', () => {
    // A country offered as a filter must have something to show: private trips and those without a vehicle do not count.
    it('counts only the public routes in a vehicle', async () => {
        client.query.mockResolvedValue({ rows: [{ code: 'ES', count: 12 }] });

        const countries = await new ItineraryRepository().getCountries();

        const [query] = client.query.mock.calls[0];
        expect(countries).toEqual([{ code: 'ES', count: 12 }]);
        expect(query).toContain('itineraries.is_public = true');
        expect(query).toContain('itineraries.vehicle_type IS NOT NULL');
    });
});

describe('the country filter of GET /itineraries', () => {
    it('takes a country code', () => {
        expect(itineraryFiltersQuerySchema.parse({ country: 'ES' }).country).toBe('ES');
    });

    it('ignores what is not one', () => {
        expect(itineraryFiltersQuerySchema.parse({ country: 'Spain' }).country).toBeUndefined();
    });
});
