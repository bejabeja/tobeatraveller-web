import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';

export class LikesRepository {
    async isLiked(itineraryId, userId) {
        const result = await client.query(
            'SELECT 1 FROM itinerary_likes WHERE user_id = $1 AND itinerary_id = $2',
            [userId, itineraryId]
        );
        return result.rowCount > 0;
    }

    // One statement: the like and its counter are written together or not at all, and the
    // counter only moves when the like was new (a double tap hits ON CONFLICT DO NOTHING).
    async addLike(itineraryId, userId) {
        const id = uuidv4();
        await client.query(
            `WITH added AS (
                 INSERT INTO itinerary_likes (id, user_id, itinerary_id)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (user_id, itinerary_id) DO NOTHING
                 RETURNING 1
             )
             UPDATE itineraries SET likes_count = likes_count + (SELECT COUNT(*) FROM added)
             WHERE id = $3`,
            [id, userId, itineraryId]
        );
    }

    async removeLike(itineraryId, userId) {
        await client.query(
            `WITH removed AS (
                 DELETE FROM itinerary_likes WHERE itinerary_id = $1 AND user_id = $2 RETURNING 1
             )
             UPDATE itineraries SET likes_count = GREATEST(likes_count - (SELECT COUNT(*) FROM removed), 0)
             WHERE id = $1`,
            [itineraryId, userId]
        );
    }

    async getLikesCount(itineraryId) {
        const result = await client.query(
            'SELECT likes_count FROM itineraries WHERE id = $1',
            [itineraryId]
        );
        return result.rows[0]?.likes_count ?? 0;
    }
}
