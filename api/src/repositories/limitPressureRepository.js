import db from '../db/clientPostgres.js';

// Fixed names, never taken from a request: they are the only thing put into the queries as text.
const LIMITED_TABLES = Object.freeze({
    vanLogEntries: 'van_log_entries',
    lifeDiaryEntries: 'life_diary_entries',
    packingLists: 'packing_lists',
    shoppingListItems: 'shopping_list_items',
    inventoryItems: 'inventory_items',
});

// Only ordinary accounts without Premium: staff and test accounts are not the community, and
// Premium has no limit to reach.
const FREE_COMMUNITY_MEMBER = `u.role = 'user' AND (u.premium_until IS NULL OR u.premium_until <= NOW())`;

export class LimitPressureRepository {
    async countFreeMembers() {
        const result = await db.query(`SELECT COUNT(*)::int AS total FROM users u WHERE ${FREE_COMMUNITY_MEMBER}`);
        return result.rows[0].total;
    }

    // How many of those have anything in the tool, and how many have at least `limit` of it.
    async countUsageByFeature(feature, limit) {
        const table = LIMITED_TABLES[feature];
        const result = await db.query(
            `SELECT COUNT(*)::int AS with_any, COUNT(*) FILTER (WHERE per_user.total >= $1)::int AS at_limit
             FROM (
                 SELECT t.user_id, COUNT(*) AS total
                 FROM ${table} t
                 JOIN users u ON u.id = t.user_id
                 WHERE ${FREE_COMMUNITY_MEMBER}
                 GROUP BY t.user_id
             ) AS per_user`,
            [limit]
        );
        return { usersWithAny: result.rows[0].with_any, usersAtLimit: result.rows[0].at_limit };
    }
}
