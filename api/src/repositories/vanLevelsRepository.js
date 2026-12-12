import client from '../db/clientPostgres.js';
import { VanLevels } from '../models/vanLevels.js';

export class VanLevelsRepository {
    async findByUserId(userId) {
        const result = await client.query(`SELECT * FROM van_levels WHERE user_id = $1`, [userId]);
        return result.rows[0] ? VanLevels.fromDb(result.rows[0]) : null;
    }

    // Each level left out (undefined) keeps what was saved; null clears it.
    async save(userId, { water, gas, battery }) {
        const result = await client.query(
            `INSERT INTO van_levels (user_id, water_percent, gas_percent, battery_percent, updated_at)
             VALUES ($1, $2, $3, $4, NOW())
             ON CONFLICT (user_id) DO UPDATE SET
                 water_percent = CASE WHEN $5 THEN EXCLUDED.water_percent ELSE van_levels.water_percent END,
                 gas_percent = CASE WHEN $6 THEN EXCLUDED.gas_percent ELSE van_levels.gas_percent END,
                 battery_percent = CASE WHEN $7 THEN EXCLUDED.battery_percent ELSE van_levels.battery_percent END,
                 updated_at = NOW()
             RETURNING *`,
            [userId, water ?? null, gas ?? null, battery ?? null, water !== undefined, gas !== undefined, battery !== undefined]
        );
        return VanLevels.fromDb(result.rows[0]);
    }
}
