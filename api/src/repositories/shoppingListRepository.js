import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';
import { ShoppingListItem } from '../models/shoppingListItem.js';
import { STOCK_TAKE_RESULT } from '../utils/supplyConstants.js';

const TAKE_AMOUNT_ATTEMPTS = 2;

export class ShoppingListRepository {
    async create(data) {
        const { userId, name, category, amount, unit, notes } = data;
        const id = data.id ?? uuidv4();

        const query = `
            INSERT INTO shopping_list_items (id, user_id, name, category, amount, unit, notes)
            VALUES ($1,$2,$3,$4,$5,$6,$7)
            RETURNING *;
        `;
        const result = await client.query(query, [
            id, userId, name, category ?? 'other', amount, unit, notes ?? null,
        ]);
        return ShoppingListItem.fromDb(result.rows[0]);
    }

    async findByUserId(userId) {
        const result = await client.query(
            `SELECT * FROM shopping_list_items WHERE user_id = $1 ORDER BY created_at ASC`,
            [userId]
        );
        return result.rows.map(ShoppingListItem.fromDb);
    }

    async findById(id) {
        const result = await client.query(`SELECT * FROM shopping_list_items WHERE id = $1`, [id]);
        return result.rows.length ? ShoppingListItem.fromDb(result.rows[0]) : null;
    }

    async countByUserId(userId) {
        const result = await client.query(
            `SELECT COUNT(*)::int AS count FROM shopping_list_items WHERE user_id = $1`,
            [userId]
        );
        return result.rows[0].count;
    }

    async findByNameAndUnit(userId, name, unit) {
        const result = await client.query(
            `SELECT * FROM shopping_list_items WHERE user_id = $1 AND LOWER(name) = LOWER($2) AND unit = $3`,
            [userId, name, unit]
        );
        return result.rows.length ? ShoppingListItem.fromDb(result.rows[0]) : null;
    }

    async update(id, data) {
        const { name, category, amount, unit, notes } = data;
        const query = `
            UPDATE shopping_list_items SET
                name = $1, category = $2, amount = $3, unit = $4, notes = $5, updated_at = CURRENT_TIMESTAMP
            WHERE id = $6
            RETURNING *;
        `;
        const result = await client.query(query, [name, category ?? 'other', amount, unit, notes ?? null, id]);
        return result.rows.length ? ShoppingListItem.fromDb(result.rows[0]) : null;
    }

    // Takes exactly `amount` out of the row, so two requests at once cannot both take the same
    // stock: deleting only when it is all that is left, lowering only when more than that is.
    // Answers what happened, or null when that much is no longer there. A second round covers
    // a change by another request between the two statements.
    async takeAmount(id, amount) {
        for (let attempt = 0; attempt < TAKE_AMOUNT_ATTEMPTS; attempt += 1) {
            const emptied = await client.query(`DELETE FROM shopping_list_items WHERE id = $1 AND amount = $2 RETURNING id`, [id, amount]);
            if (emptied.rowCount > 0) return STOCK_TAKE_RESULT.EMPTIED;
            const reduced = await client.query(
                `UPDATE shopping_list_items SET amount = amount - $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND amount > $2 RETURNING id`,
                [id, amount]
            );
            if (reduced.rowCount > 0) return STOCK_TAKE_RESULT.REDUCED;
        }
        return null;
    }

    // Undoes takeAmount when what the amount was meant for could not be saved.
    async putBack(item, amount) {
        await client.query(
            `INSERT INTO shopping_list_items (id, user_id, name, category, amount, unit, notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             ON CONFLICT (id) DO UPDATE SET amount = shopping_list_items.amount + EXCLUDED.amount, updated_at = CURRENT_TIMESTAMP`,
            [item.id, item.userId, item.name, item.category ?? 'other', amount, item.unit, item.notes ?? null]
        );
    }

    async delete(id) {
        await client.query(`DELETE FROM shopping_list_items WHERE id = $1`, [id]);
    }
}
