import express from 'express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const TRIP_ID = 'a0000002-0000-0000-0000-000000000011';
const getItineraryById = vi.fn();

vi.mock('../../db/clientPostgres.js', () => ({ default: { query: vi.fn() } }));
vi.mock('../../config/config.js', () => ({ default: { appUrl: 'https://tobeatraveller.com' } }));
vi.mock('../../services/itineraryService.js', () => ({
    ItineraryService: class { getItineraryById(...args) { return getItineraryById(...args); } },
}));

import { createOgRouter } from '../../routes/ogRouter.js';

// Regression: a trip shared in WhatsApp or Instagram was previewed in English on a site in Spanish.
describe('the preview of a shared trip', () => {
    let server;
    let baseUrl;

    beforeAll(async () => {
        const app = express();
        app.use('/og', createOgRouter());
        server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
        baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    afterAll(() => new Promise((resolve) => server.close(resolve)));

    it('shows the trip in Spanish, with its own title, and says the page is in Spanish', async () => {
        getItineraryById.mockResolvedValue({
            title: '7 días por el Pirineo en furgo', description: 'Valles altos y pueblos de piedra.', tripTotalDays: 7, photoUrl: null,
        });

        const page = await (await fetch(`${baseUrl}/og/itinerary/${TRIP_ID}`)).text();

        expect(getItineraryById).toHaveBeenCalledWith(TRIP_ID, null, 'es');
        expect(page).toContain('<html lang="es">');
        expect(page).toContain('<meta property="og:title"       content="7 días por el Pirineo en furgo" />');
    });
});
