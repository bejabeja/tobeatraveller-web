import client from '../db/clientPostgres.js';
import { toDateOnlyString } from '../models/vanLogEntry.js';
import { COUNTRY_VISITS_SQL, livedTripCondition } from './badgeRepository.js';

// The recap is seen in December, before the year ends: it only covers the
// part of the year lived so far, from $2 to today (or to $3 in January).
const LIVED_UNTIL = 'LEAST($3::date, CURRENT_DATE)';

// Every day of the year lived so far the user was on the road, with the
// country when known: each day covered by a trip they really made, and each
// van log and diary entry. The same sources as the passport, so the recap
// and the passport agree.
const YEAR_DAYS_SQL = `
    SELECT location_country_code AS code, entry_date AS day
    FROM van_log_entries WHERE user_id = $1 AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}
    UNION ALL
    SELECT location_country_code, entry_date
    FROM life_diary_entries WHERE user_id = $1 AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}
    UNION ALL
    SELECT i.location_country_code, d::date
    FROM itineraries i
    CROSS JOIN LATERAL generate_series(GREATEST(i.start_date, $2::date), LEAST(i.end_date, ${LIVED_UNTIL}), INTERVAL '1 day') AS d
    WHERE i.user_id = $1 AND ${livedTripCondition('i')} AND i.start_date <= ${LIVED_UNTIL} AND i.end_date >= $2::date
`;

// The yearly recap's figures, computed on demand from the user's own data.
// All private to them: only the recap's owner ever sees them.
export class RecapRepository {
    // Each country of the year, with how many days were spent there, when it
    // was first visited ever (to tell the new ones apart), and whether others
    // see it on the passport: a public trip ever went there, or the user
    // marked it themselves. The rest come only from what only they see.
    async getCountries(userId, from, to) {
        const result = await client.query(
            `WITH days AS (${YEAR_DAYS_SQL}),
                  first_visits AS (
                      SELECT code, MIN(visited_on) AS first_ever, BOOL_OR(is_public) AS has_public_visit
                      FROM (${COUNTRY_VISITS_SQL}) visits GROUP BY code
                  )
             SELECT days.code, COUNT(DISTINCT days.day) AS days, first_visits.first_ever,
                    first_visits.has_public_visit OR EXISTS (
                        SELECT 1 FROM user_declared_countries declared
                        WHERE declared.user_id = $1 AND declared.country_code = days.code
                    ) AS is_public
             FROM days JOIN first_visits ON first_visits.code = days.code
             WHERE days.code IS NOT NULL
             GROUP BY days.code, first_visits.first_ever, first_visits.has_public_visit
             ORDER BY days DESC, days.code`,
            [userId, from, to]
        );
        return result.rows.map(row => ({
            code: row.code,
            days: Number(row.days),
            firstEverVisitedOn: toDateOnlyString(row.first_ever),
            isPublic: row.is_public,
        }));
    }

    async getDaysOnRoad(userId, from, to) {
        const result = await client.query(
            `SELECT COUNT(DISTINCT day) AS days FROM (${YEAR_DAYS_SQL}) year_days`,
            [userId, from, to]
        );
        return Number(result.rows[0].days);
    }

    // Trips they really made that started during the year, how many of them are public (all a
    // shared image counts unless they include the private ones), the longest of them and the
    // longest of the public ones, the only one whose title a shared image shows on its own.
    async getTrips(userId, from, to) {
        const [count, longest] = await Promise.all([
            client.query(
                `SELECT COUNT(*) AS count, COUNT(*) FILTER (WHERE is_public) AS public_count FROM itineraries
                 WHERE user_id = $1 AND ${livedTripCondition('itineraries')} AND start_date BETWEEN $2::date AND ${LIVED_UNTIL}`,
                [userId, from, to]
            ),
            client.query(
                `SELECT DISTINCT ON (is_public) title, (end_date - start_date + 1) AS days, is_public FROM itineraries
                 WHERE user_id = $1 AND ${livedTripCondition('itineraries')} AND start_date BETWEEN $2::date AND ${LIVED_UNTIL}
                 ORDER BY is_public, days DESC, start_date`,
                [userId, from, to]
            ),
        ]);
        const [longestTrip = null] = longest.rows
            .map(row => ({ title: row.title, days: Number(row.days) }))
            .sort((a, b) => b.days - a.days);
        const longestPublicRow = longest.rows.find(row => row.is_public);
        return {
            count: Number(count.rows[0].count),
            publicCount: Number(count.rows[0].public_count),
            longest: longestTrip,
            longestPublic: longestPublicRow ? { title: longestPublicRow.title, days: Number(longestPublicRow.days) } : null,
        };
    }

    // Litres are an estimate: only fuel entries with both the amount and the
    // price per litre logged can be converted. The kilometres are those between the first and the
    // last odometer reading logged in the year.
    async getVanLog(userId, from, to) {
        const result = await client.query(
            `SELECT COUNT(*) AS entries,
                    COUNT(*) FILTER (WHERE category = 'overnight_stay') AS nights,
                    COUNT(*) FILTER (WHERE category = 'fuel') AS refuels,
                    COALESCE(SUM(amount / price_per_liter)
                        FILTER (WHERE category = 'fuel' AND amount IS NOT NULL AND price_per_liter > 0), 0) AS liters,
                    COALESCE(MAX(odometer_km) - MIN(odometer_km), 0) AS kilometers
             FROM van_log_entries WHERE user_id = $1 AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}`,
            [userId, from, to]
        );
        const row = result.rows[0];
        return {
            entries: Number(row.entries),
            nights: Number(row.nights),
            refuels: Number(row.refuels),
            liters: Number(row.liters),
            kilometers: Number(row.kilometers),
        };
    }

    // What was spent in each currency, never added up together, and what most of it went on.
    // The currency used the most goes first.
    async getSpending(userId, from, to) {
        const result = await client.query(
            `WITH by_category AS (
                 SELECT currency, category, SUM(amount) AS total, COUNT(*) AS entries
                 FROM van_log_entries
                 WHERE user_id = $1 AND amount > 0 AND currency IS NOT NULL AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}
                 GROUP BY currency, category
             )
             SELECT currency, SUM(total) AS total, (ARRAY_AGG(category ORDER BY total DESC, category))[1] AS top_category
             FROM by_category
             GROUP BY currency
             ORDER BY SUM(entries) DESC, currency`,
            [userId, from, to]
        );
        return result.rows.map(row => ({ currency: row.currency, total: Number(row.total), topCategory: row.top_category }));
    }

    async getDiary(userId, from, to) {
        const result = await client.query(
            `SELECT COUNT(*) AS entries, COUNT(*) FILTER (WHERE would_return) AS would_return
             FROM life_diary_entries WHERE user_id = $1 AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}`,
            [userId, from, to]
        );
        const row = result.rows[0];
        return { entries: Number(row.entries), wouldReturn: Number(row.would_return) };
    }

    // The best moment of the year, in their own words: from a place they would return to if there
    // is one, and the one they wrote the most about.
    async getBestMoment(userId, from, to) {
        const result = await client.query(
            `SELECT best_moment, location_name, entry_date FROM life_diary_entries
             WHERE user_id = $1 AND TRIM(best_moment) <> '' AND entry_date BETWEEN $2::date AND ${LIVED_UNTIL}
             ORDER BY COALESCE(would_return, FALSE) DESC, LENGTH(best_moment) DESC, entry_date LIMIT 1`,
            [userId, from, to]
        );
        const row = result.rows[0];
        return row ? { text: row.best_moment, place: row.location_name, date: toDateOnlyString(row.entry_date) } : null;
    }

    async getBadgesEarned(userId, from, to) {
        const result = await client.query(
            `SELECT badge_id FROM user_badges
             WHERE user_id = $1 AND earned_at >= $2::date AND earned_at < $3::date + 1
             ORDER BY earned_at`,
            [userId, from, to]
        );
        return result.rows.map(row => row.badge_id);
    }

    // Who has something to see in the year's recap, for the announcement:
    // activity in the part of the year lived so far, like the recap itself.
    async findUsersWithActivity(from, to) {
        const result = await client.query(
            `SELECT user_id FROM van_log_entries WHERE entry_date BETWEEN $1::date AND LEAST($2::date, CURRENT_DATE)
             UNION
             SELECT user_id FROM life_diary_entries WHERE entry_date BETWEEN $1::date AND LEAST($2::date, CURRENT_DATE)
             UNION
             SELECT user_id FROM itineraries
             WHERE ${livedTripCondition('itineraries')} AND start_date <= LEAST($2::date, CURRENT_DATE) AND end_date >= $1::date`,
            [from, to]
        );
        return result.rows.map(row => row.user_id);
    }
}
