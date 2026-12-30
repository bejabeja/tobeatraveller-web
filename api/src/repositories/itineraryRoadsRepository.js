import client from '../db/clientPostgres.js';

export class ItineraryRoadsRepository {
    async findByItineraryId(itineraryId) {
        const result = await client.query(
            'SELECT stops_key, roads, pending, updated_at FROM itinerary_roads WHERE itinerary_id = $1',
            [itineraryId]
        );
        const row = result.rows[0];
        return row ? { stopsKey: row.stops_key, roads: row.roads, pending: row.pending, updatedAt: row.updated_at } : null;
    }

    async save(itineraryId, { stopsKey, roads, pending }) {
        await client.query(
            `INSERT INTO itinerary_roads (itinerary_id, stops_key, roads, pending)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (itinerary_id)
             DO UPDATE SET stops_key = EXCLUDED.stops_key, roads = EXCLUDED.roads, pending = EXCLUDED.pending, updated_at = NOW()`,
            [itineraryId, stopsKey, JSON.stringify(roads), JSON.stringify(pending)]
        );
    }
}
