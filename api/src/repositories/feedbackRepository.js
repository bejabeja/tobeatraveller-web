import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';

const toFeedback = (row) => ({
    id: row.id,
    userId: row.user_id,
    username: row.username ?? null,
    kind: row.kind,
    message: row.message,
    page: row.page,
    device: row.device,
    status: row.status,
    createdAt: row.created_at,
});

export class FeedbackRepository {
    async create({ userId, kind, message, page, device }) {
        const result = await client.query(
            `INSERT INTO feedback (id, user_id, kind, message, page, device)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [uuidv4(), userId, kind, message, page ?? null, device]
        );
        return toFeedback(result.rows[0]);
    }

    async findPage({ status, limit, offset }) {
        const values = [];
        let whereClause = '';
        if (status) {
            values.push(status);
            whereClause = `WHERE f.status = $${values.length}`;
        }
        values.push(limit, offset);
        const [page, count] = await Promise.all([
            client.query(
                `SELECT f.*, u.username
                 FROM feedback f
                 LEFT JOIN users u ON u.id = f.user_id
                 ${whereClause}
                 ORDER BY f.created_at DESC, f.id DESC
                 LIMIT $${values.length - 1} OFFSET $${values.length}`,
                values
            ),
            client.query(
                `SELECT COUNT(*)::int AS total FROM feedback f ${whereClause}`,
                status ? [status] : []
            ),
        ]);
        return { feedback: page.rows.map(toFeedback), totalCount: count.rows[0].total };
    }

    async updateStatus(feedbackId, status) {
        const result = await client.query(
            `WITH updated AS (
                 UPDATE feedback SET status = $2 WHERE id = $1 RETURNING *
             )
             SELECT updated.*, u.username
             FROM updated
             LEFT JOIN users u ON u.id = updated.user_id`,
            [feedbackId, status]
        );
        return result.rows[0] ? toFeedback(result.rows[0]) : null;
    }

    async findByUserId(userId) {
        const result = await client.query(
            `SELECT * FROM feedback WHERE user_id = $1 ORDER BY created_at DESC`,
            [userId]
        );
        return result.rows.map(toFeedback);
    }

    async deleteOlderThan(months) {
        const result = await client.query(
            `DELETE FROM feedback WHERE created_at < NOW() - make_interval(months => $1)`,
            [months]
        );
        return result.rowCount;
    }
}
