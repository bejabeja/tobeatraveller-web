import { describe, expect, it, vi } from 'vitest';
import { ItineraryController } from '../../controllers/itineraryController.js';
import { NotFoundError } from '../../errors/NotFoundError.js';

describe('ItineraryController.getItineraryById', () => {
    // Regression: an id that is not a UUID reached the database, which turned it down, and the
    // apps got a 400 that showed a generic error instead of the page for a trip that does not exist.
    it.each(['no-existe', '123'])('answers not found for the id "%s", without asking the service', async (id) => {
        const service = { getItineraryById: vi.fn() };
        const next = vi.fn();

        await new ItineraryController(service).getItineraryById({ params: { id }, acceptsLanguages: () => 'es' }, {}, next);

        expect(next.mock.calls[0][0]).toBeInstanceOf(NotFoundError);
        expect(service.getItineraryById).not.toHaveBeenCalled();
    });

    it('asks the service for a trip whose id is a UUID', async () => {
        const id = '7b0c5d8e-1f2a-4b3c-9d4e-5f6a7b8c9d0e';
        const service = { getItineraryById: vi.fn().mockResolvedValue({ id }) };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        await new ItineraryController(service).getItineraryById({ params: { id }, acceptsLanguages: () => 'es' }, res, vi.fn());

        expect(res.json).toHaveBeenCalledWith({ id });
    });
});
