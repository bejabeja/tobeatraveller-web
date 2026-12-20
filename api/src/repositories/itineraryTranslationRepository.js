import client from '../db/clientPostgres.js';

export class ItineraryTranslationRepository {
    async findByItineraryIds(itineraryIds, languages) {
        if (!itineraryIds.length) return [];
        const result = await client.query(
            `SELECT itinerary_id, language, title, description, location_name, location_label
             FROM itinerary_translations
             WHERE itinerary_id = ANY($1::uuid[]) AND language = ANY($2::varchar[])`,
            [itineraryIds, languages]
        );
        return result.rows.map((row) => ({
            itineraryId: row.itinerary_id,
            language: row.language,
            title: row.title,
            description: row.description,
            locationName: row.location_name,
            locationLabel: row.location_label,
        }));
    }

    async findPlacesByItineraryId(itineraryId, languages) {
        const result = await client.query(
            `SELECT ip.place_id, ip.day_number, ip.order_index, ipt.language, ipt.title, ipt.description
             FROM itinerary_place_translations ipt
             JOIN itinerary_places ip ON ip.id = ipt.itinerary_place_id
             WHERE ip.itinerary_id = $1 AND ipt.language = ANY($2::varchar[])`,
            [itineraryId, languages]
        );
        return result.rows.map((row) => ({
            placeId: row.place_id,
            language: row.language,
            dayNumber: row.day_number,
            orderIndex: row.order_index,
            title: row.title,
            description: row.description,
        }));
    }

    async deleteByItineraryId(itineraryId) {
        await client.query('DELETE FROM itinerary_translations WHERE itinerary_id = $1', [itineraryId]);
    }

    async deleteStopsByPlaceIds(itineraryId, placeIds) {
        await client.query(
            `DELETE FROM itinerary_place_translations
             WHERE itinerary_place_id IN (
                 SELECT id FROM itinerary_places WHERE itinerary_id = $1 AND place_id = ANY($2::uuid[])
             )`,
            [itineraryId, placeIds]
        );
    }
}
