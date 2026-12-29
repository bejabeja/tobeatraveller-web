import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';
import { Comment } from '../models/comment.js';
import { notBlockedWithViewer } from '../utils/blockFilter.js';

export class CommentsRepository {
  async addComment(userId, itineraryId, content) {
    const id = uuidv4();
    const result = await client.query(
      `WITH inserted AS (
         INSERT INTO itinerary_comments (id, user_id, itinerary_id, content)
         VALUES ($1, $2, $3, $4)
         RETURNING *
       ), counted AS (
         UPDATE itineraries SET comments_count = comments_count + 1 WHERE id = $3
       )
       SELECT inserted.*, u.username, u.avatar_url
       FROM inserted
       JOIN users u ON u.id = inserted.user_id;`,
      [id, userId, itineraryId, content]
    );
    return Comment.fromDB(result.rows[0]);
  }

  async getCommentsByItinerary(itineraryId, { limit, offset, viewerId }) {
    const values = [itineraryId, limit, offset];
    let blockedFilter = '';
    if (viewerId) {
      values.push(viewerId);
      blockedFilter = `AND ${notBlockedWithViewer('$4', 'ic.user_id')}`;
    }
    const query = `
          SELECT
            ic.id,
            ic.user_id,
            ic.itinerary_id,
            ic.content,
            ic.created_at,
            u.username,
            u.avatar_url
          FROM itinerary_comments ic
          JOIN users u ON ic.user_id = u.id
          WHERE ic.itinerary_id = $1 AND ic.moderation_hidden_at IS NULL ${blockedFilter}
          ORDER BY ic.created_at ASC, ic.id ASC
          LIMIT $2 OFFSET $3;
        `;
    const result = await client.query(query, values);
    return result.rows.map(row => Comment.fromDB(row));
  }

  async countByItinerary(itineraryId, viewerId = null) {
    const result = await client.query(
      `SELECT COUNT(*)::int AS count FROM itinerary_comments ic
       WHERE ic.itinerary_id = $1 AND ic.moderation_hidden_at IS NULL ${viewerId ? `AND ${notBlockedWithViewer('$2', 'ic.user_id')}` : ''}`,
      viewerId ? [itineraryId, viewerId] : [itineraryId]
    );
    return result.rows[0].count;
  }

  // Who goes by that name among those who commented on the trip, unless blocked with the author
  // of the new comment or with the owner of the trip.
  async findCommenterId({ itineraryId, username, authorId, ownerId }) {
    const result = await client.query(
      `SELECT u.id FROM itinerary_comments ic
       JOIN users u ON u.id = ic.user_id
       WHERE ic.itinerary_id = $1 AND u.username = $2 AND ic.moderation_hidden_at IS NULL
         AND ${notBlockedWithViewer('$3', 'u.id')}
         AND ${notBlockedWithViewer('$4', 'u.id')}
       LIMIT 1`,
      [itineraryId, username, authorId, ownerId]
    );
    return result.rows[0]?.id ?? null;
  }

  async deleteComment(commentId) {
    await client.query(
      `WITH removed AS (
         DELETE FROM itinerary_comments WHERE id = $1 RETURNING itinerary_id
       )
       UPDATE itineraries SET comments_count = GREATEST(comments_count - 1, 0)
       WHERE id IN (SELECT itinerary_id FROM removed);`,
      [commentId]
    );
  }

  async getCommentById(commentId) {
    const query = `
          SELECT ic.*, u.username, u.avatar_url
          FROM itinerary_comments ic
          JOIN users u ON ic.user_id = u.id
          WHERE ic.id = $1 AND ic.moderation_hidden_at IS NULL;
        `;
    const result = await client.query(query, [commentId]);
    return result.rows[0] ? Comment.fromDB(result.rows[0]) : null;
  }

  // A comment taken down after a report stays in the table, out of sight, so it can be put back.
  async hideForModeration(commentId) {
    await client.query(
      `WITH hidden AS (
         UPDATE itinerary_comments SET moderation_hidden_at = NOW()
         WHERE id = $1 AND moderation_hidden_at IS NULL RETURNING itinerary_id
       )
       UPDATE itineraries SET comments_count = GREATEST(comments_count - 1, 0)
       WHERE id IN (SELECT itinerary_id FROM hidden);`,
      [commentId]
    );
  }

  async restoreAfterModeration(commentId) {
    const result = await client.query(
      `WITH restored AS (
         UPDATE itinerary_comments SET moderation_hidden_at = NULL
         WHERE id = $1 AND moderation_hidden_at IS NOT NULL RETURNING itinerary_id
       )
       UPDATE itineraries SET comments_count = comments_count + 1
       WHERE id IN (SELECT itinerary_id FROM restored);`,
      [commentId]
    );
    return result.rowCount > 0;
  }
}
