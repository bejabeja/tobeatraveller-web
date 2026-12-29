import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';
import { IDEAL_FOR_STOPS, SEASON_MONTHS } from '../utils/routeFilters.js';
import { Itinerary } from '../models/itinerary.js';
import { countryCodeFromLabel } from '../utils/countryCodes.js';
import { notBlockedWithViewer } from '../utils/blockFilter.js';
import { containsPattern } from '../utils/likePattern.js';

const DEFAULT_ORDER_BY = 'ORDER BY created_at DESC';
const OTHER_CATEGORY = 'other';
// Looked up with Object.hasOwn: a sortBy of "constructor" must not find something on the prototype.
const ORDER_BY_SORT_OPTION = {
  liked:     'ORDER BY likes_count DESC',
  commented: 'ORDER BY comments_count DESC',
  cheapest:  'ORDER BY budget ASC',
  recent:    DEFAULT_ORDER_BY,
  official:  "ORDER BY (users.role = 'official') DESC, created_at DESC",
  featured:  "ORDER BY (itineraries.vehicle_type IS NOT NULL) DESC, (users.role = 'official') DESC, likes_count DESC, created_at DESC",
};

// An official route shown in Spanish is found by the Spanish title the visitor read.
// The name is saved in English and the label in the language of whoever chose it: "Sevilla" finds "Seville".
const placeMatches = (paramIndex) =>
  `(LOWER(location_name) LIKE LOWER($${paramIndex}) OR LOWER(location_label) LIKE LOWER($${paramIndex}))`;

const translatedTitleMatches = (paramIndex) => `EXISTS (
  SELECT 1 FROM itinerary_translations
  WHERE itinerary_translations.itinerary_id = itineraries.id
    AND LOWER(itinerary_translations.title) LIKE LOWER($${paramIndex})
)`;

export class ItineraryRepository {
  async findByUserId(userId) {
    const result = await client.query(
      `SELECT * FROM itineraries WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows.map(Itinerary.fromDb);
  }

  async findPublicByUserId(userId) {
    const result = await client.query(
      `SELECT * FROM itineraries WHERE user_id = $1 AND is_public = true ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows.map(Itinerary.fromDb);
  }

  // Covers both the itinerary cover photo and its gallery images, so a user
  // deletion can clean up every Cloudinary asset before the DB cascade removes the rows.
  async findImagePublicIdsByUserId(userId) {
    const result = await client.query(
      `SELECT photo_public_id FROM itineraries WHERE user_id = $1 AND photo_public_id IS NOT NULL
       UNION ALL
       SELECT ii.photo_public_id FROM itinerary_images ii
       JOIN itineraries i ON i.id = ii.itinerary_id
       WHERE i.user_id = $1 AND ii.photo_public_id IS NOT NULL`,
      [userId]
    );
    return result.rows.map(row => row.photo_public_id);
  }

  async findById(itineraryId) {
    const query = `SELECT * FROM itineraries WHERE id = $1`;
    const result = await client.query(query, [itineraryId]);
    return result.rows.length ? Itinerary.fromDb(result.rows[0]) : null;
  }

  // The copy a person already keeps of someone else's trip.
  async findCopyId(sourceId, userId) {
    const result = await client.query(
      `SELECT id FROM itineraries WHERE cloned_from_itinerary_id = $1 AND user_id = $2 ORDER BY created_at DESC LIMIT 1`,
      [sourceId, userId]
    );
    return result.rows[0]?.id ?? null;
  }

  async hideForModeration(itineraryId) {
    await client.query(
      `UPDATE itineraries SET is_public = false, moderation_hidden_at = NOW() WHERE id = $1`,
      [itineraryId]
    );
  }

  // Lifts the ban on publishing: it stays private until its owner chooses to publish it again.
  async restoreAfterModeration(itineraryId) {
    const result = await client.query(
      `UPDATE itineraries SET moderation_hidden_at = NULL WHERE id = $1 AND moderation_hidden_at IS NOT NULL`,
      [itineraryId]
    );
    return result.rowCount > 0;
  }

  async findPublicSitemapEntries() {
    const result = await client.query(`
      SELECT i.id, i.updated_at
      FROM itineraries i
      JOIN users u ON u.id = i.user_id
      WHERE i.is_public = true AND u.role != 'test'
      ORDER BY i.updated_at DESC
    `);
    return result.rows.map((row) => ({ id: row.id, updatedAt: row.updated_at }));
  }

  async create(itineraryData) {
    const {
      userId, title, description, location, startDate, endDate, totalDays,
      numberOfPeople, category, budget, currency, photoUrl, photoPublicId, photoCredit, isPublic, vehicleType,
      source, clonedFromItineraryId
    } = itineraryData;
    const id = uuidv4();

    const query = `
            INSERT INTO itineraries (
                id, user_id, title, description,
                location_name, location_label, latitude, longitude,
                start_date, end_date, number_of_people,
                category, budget, currency, photo_url, photo_public_id, is_public, source,
                cloned_from_itinerary_id, location_country_code, total_days, vehicle_type, photo_credit
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
            RETURNING *;
        `;

    const result = await client.query(query, [
      id, userId, title, description,
      location.name, location.label, location.lat, location.lon,
      startDate, endDate, numberOfPeople, category ?? null, budget, currency, photoUrl, photoPublicId,
      isPublic ?? true, source ?? 'itinerary', clonedFromItineraryId ?? null, countryCodeFromLabel(location.label), totalDays,
      vehicleType ?? null, photoCredit ?? null
    ]);

    return Itinerary.fromDb(result.rows[0]);
  }

  async update(itineraryId, itineraryData) {
    const {
      title, description, location, startDate, endDate, totalDays,
      numberOfPeople, budget, currency, category, photoUrl, photoPublicId, photoCredit, isPublic, vehicleType, clonedFromItineraryId
    } = itineraryData;

    const query = `
            UPDATE itineraries SET
                title = $2, description = $3,
                location_name = $4, location_label = $5,
                latitude = $6, longitude = $7,
                start_date = $8, end_date = $9,
                number_of_people = $10, budget = $11,
                currency = $12, category = $13,
                photo_url = $14, photo_public_id = $15, photo_credit = $22,
                is_public = $16,
                location_country_code = $17,
                cloned_from_itinerary_id = $18,
                total_days = $19,
                vehicle_type = CASE WHEN $21::boolean THEN $20::varchar ELSE vehicle_type END,
                updated_at = NOW()
            WHERE id = $1 RETURNING *;
        `;

    const result = await client.query(query, [
      itineraryId, title, description,
      location.name, location.label, location.lat, location.lon,
      startDate, endDate, numberOfPeople,
      budget, currency, category ?? null, photoUrl, photoPublicId,
      isPublic ?? true, countryCodeFromLabel(location.label), clonedFromItineraryId ?? null, totalDays,
      // Null clears it; a caller that does not send it (a bundle from before the field) leaves it as it was.
      vehicleType ?? null, vehicleType !== undefined, photoCredit ?? null
    ]);
    return Itinerary.fromDb(result.rows[0]);
  }

  async updateVisibility(itineraryId, isPublic) {
    await client.query(`UPDATE itineraries SET is_public = $2, updated_at = NOW() WHERE id = $1`, [itineraryId, isPublic]);
  }

  async delete(itineraryId) {
    await client.query(`DELETE FROM itineraries WHERE id = $1`, [itineraryId]);
  }

  async linkPlace(itineraryId, placeId, orderIndex, dayNumber = 1, description = null) {
    const id = uuidv4();
    await client.query(
      `INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description) VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, itineraryId, placeId, orderIndex, dayNumber, description]
    );
  }

  async updatePlaceOrder(itineraryId, { id: placeId, orderIndex, dayNumber = 1, description = null }) {
    const query = `
            UPDATE itinerary_places
            SET order_index = $2, day_number = $4, description = $5
            WHERE itinerary_id = $1 AND place_id = $3
            RETURNING *;
        `;
    const result = await client.query(query, [itineraryId, orderIndex, placeId, dayNumber, description]);
    return result.rows[0];
  }

  async unlinkPlace(itineraryId, placeId) {
    await client.query(
      `DELETE FROM itinerary_places WHERE itinerary_id = $1 AND place_id = $2`,
      [itineraryId, placeId]
    );
  }

  async linkImage(itineraryId, photoUrl, photoPublicId, orderIndex = 0) {
    const id = uuidv4();
    await client.query(
      `INSERT INTO itinerary_images (id, itinerary_id, photo_url, photo_public_id, order_index) VALUES ($1, $2, $3, $4, $5)`,
      [id, itineraryId, photoUrl, photoPublicId, orderIndex]
    );
    return { id, photoUrl, photoPublicId, orderIndex };
  }

  async unlinkImage(itineraryId, imageId) {
    await client.query(
      `DELETE FROM itinerary_images WHERE itinerary_id = $1 AND id = $2`,
      [itineraryId, imageId]
    );
  }

  async getImagesByItineraryId(itineraryId) {
    const result = await client.query(
      `SELECT * FROM itinerary_images WHERE itinerary_id = $1 ORDER BY order_index`,
      [itineraryId]
    );
    return result.rows.map(row => ({
      id: row.id,
      photoUrl: row.photo_url,
      photoPublicId: row.photo_public_id,
      orderIndex: row.order_index,
    }));
  }

  // The app is for van life: a route by van comes before any trip with more likes.
  async findFeatured(limit = 3) {
    const query = `
      SELECT itineraries.*
      FROM itineraries
      JOIN users ON itineraries.user_id = users.id
      WHERE users.role != 'test' AND itineraries.is_public = true
      ${ORDER_BY_SORT_OPTION.featured}, itineraries.id
      LIMIT $1
    `;
    const result = await client.query(query, [limit]);
    return result.rows.map(Itinerary.fromDb);
  }

  async findLastByUserId(userId) {
    const query = `SELECT * FROM itineraries WHERE user_id = $1 AND is_public = true ORDER BY created_at DESC LIMIT 1`;
    const result = await client.query(query, [userId]);
    return result.rows.length ? Itinerary.fromDb(result.rows[0]) : null;
  }

  async findActiveByUserId(userId) {
    const query = `SELECT * FROM itineraries WHERE user_id = $1 AND is_public = true AND CURRENT_DATE BETWEEN start_date AND end_date ORDER BY start_date DESC LIMIT 1`;
    const result = await client.query(query, [userId]);
    return result.rows.length ? Itinerary.fromDb(result.rows[0]) : null;
  }

  async getDestinations() {
    const result = await client.query(`
      SELECT
        location_name AS name,
        MAX(location_label) AS label,
        ROUND(AVG(latitude)::numeric, 6) AS lat,
        ROUND(AVG(longitude)::numeric, 6) AS lon,
        MAX(location_country_code) AS "countryCode",
        COUNT(*)::int AS count
      FROM itineraries
      JOIN users ON itineraries.user_id = users.id
      WHERE itineraries.is_public = true
        AND users.role != 'test'
        AND latitude IS NOT NULL
        AND longitude IS NOT NULL
        AND latitude != 0
        AND longitude != 0
      GROUP BY location_name
      ORDER BY count DESC
      LIMIT 300
    `);
    return result.rows;
  }

  // Where the public routes in a vehicle are, the country with most of them first.
  async getCountries() {
    const { conditions, values } = this.buildFilters({ withVehicle: true });
    const result = await client.query(
      `SELECT location_country_code AS code, COUNT(*)::int AS count
       FROM itineraries
       JOIN users ON itineraries.user_id = users.id
       WHERE ${conditions.join(' AND ')} AND location_country_code IS NOT NULL
       GROUP BY location_country_code
       ORDER BY count DESC, code`,
      values
    );
    return result.rows;
  }

  async getStats() {
    const result = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM itineraries JOIN users ON itineraries.user_id = users.id WHERE users.role != 'test') AS trips,
        (SELECT COUNT(*) FROM users WHERE role != 'test') AS travelers,
        (SELECT COUNT(DISTINCT location_name) FROM itineraries JOIN users ON itineraries.user_id = users.id WHERE users.role != 'test') AS destinations
    `);
    const row = result.rows[0];
    return {
      trips: parseInt(row.trips, 10),
      travelers: parseInt(row.travelers, 10),
      destinations: parseInt(row.destinations, 10),
    };
  }

  async getTotalByUserId(userId) {
    const result = await client.query(
      `SELECT COUNT(*) AS total FROM itineraries WHERE user_id = $1 AND is_public = true`, [userId]
    );
    return parseInt(result.rows[0].total, 10);
  }

  buildFilters(filters, indexStart = 1) {
    const conditions = [`users.role != 'test'`, `itineraries.is_public = true`];
    const values = [];
    let i = indexStart;

    if (filters.category && filters.category !== 'all') {
      // A trip with no category counts as "other", the one filter that would otherwise miss it.
      const orNoCategory = filters.category === OTHER_CATEGORY ? ' OR category IS NULL' : '';
      conditions.push(`(category = $${i++}${orNoCategory})`);
      values.push(filters.category);
    }

    // Slept in a van, a motorhome or a car: any trip with a kind of vehicle.
    if (filters.withVehicle) {
      conditions.push('itineraries.vehicle_type IS NOT NULL');
    }

    if (filters.vehicleType) {
      conditions.push(`itineraries.vehicle_type = $${i++}`);
      values.push(filters.vehicleType);
    }

    if (filters.country) {
      conditions.push(`itineraries.location_country_code = $${i++}`);
      values.push(filters.country);
    }

    // South of the equator the seasons are the other way round: January in Chile is summer.
    if (filters.season) {
      conditions.push(
        `(EXTRACT(MONTH FROM itineraries.start_date)::int + CASE WHEN itineraries.latitude < 0 THEN 6 ELSE 0 END) % 12 = ANY($${i++}::int[])`
      );
      values.push(SEASON_MONTHS[filters.season]);
    }

    if (filters.idealFor) {
      const { categories, minStops } = IDEAL_FOR_STOPS[filters.idealFor];
      conditions.push(`(
        SELECT COUNT(*) FROM itinerary_places
        JOIN places ON places.id = itinerary_places.place_id
        WHERE itinerary_places.itinerary_id = itineraries.id AND places.category = ANY($${i}::text[])
      ) >= $${i + 1}`);
      i += 2;
      values.push(categories, minStops);
    }

    if (filters.destination) {
      conditions.push(placeMatches(i++));
      values.push(containsPattern(filters.destination));
    }

    if (filters.search) {
      conditions.push(`(LOWER(title) LIKE LOWER($${i}) OR LOWER(description) LIKE LOWER($${i}) OR ${translatedTitleMatches(i)})`);
      values.push(containsPattern(filters.search));
      i++;
    }

    // A single merged search box (client's Filters.jsx) sends this instead of
    // destination/search separately: those two are AND'd together above, so
    // reusing them for one query would wrongly require a location match AND
    // a title/description match at once instead of either one.
    if (filters.query) {
      conditions.push(
        `(${placeMatches(i)} OR LOWER(title) LIKE LOWER($${i}) OR LOWER(description) LIKE LOWER($${i}) OR ${translatedTitleMatches(i)})`
      );
      values.push(containsPattern(filters.query));
      i++;
    }

    if (filters.budgetMin !== undefined) {
      conditions.push(`budget >= $${i++}`);
      values.push(filters.budgetMin);
    }

    if (filters.budgetMax !== undefined) {
      conditions.push(`budget <= $${i++}`);
      values.push(filters.budgetMax);
    }

    if (filters.durationMin !== undefined) {
      conditions.push(`total_days >= $${i++}`);
      values.push(filters.durationMin);
    }

    if (filters.durationMax !== undefined) {
      conditions.push(`total_days <= $${i++}`);
      values.push(filters.durationMax);
    }

    if (filters.startDateMin) {
      conditions.push(`start_date::date >= $${i++}::date`);
      values.push(filters.startDateMin);
    }

    if (filters.startDateMax) {
      conditions.push(`start_date::date <= $${i++}::date`);
      values.push(filters.startDateMax);
    }

    if (filters.travelersCount) {
      switch (filters.travelersCount) {
        case 'solo':
          conditions.push(`number_of_people = $${i++}`);
          values.push(1);
          break;
        case 'couple':
          conditions.push(`number_of_people = $${i++}`);
          values.push(2);
          break;
        case 'group':
          conditions.push(`number_of_people BETWEEN $${i} AND $${i + 1}`);
          i += 2;
          values.push(3, 5);
          break;
        case 'large':
          conditions.push(`number_of_people >= $${i++}`);
          values.push(6);
          break;
      }
    }

    if (filters.currency) {
      conditions.push(`UPPER(currency) = UPPER($${i++})`);
      values.push(filters.currency);
    }

    if (filters.viewerId) {
      conditions.push(notBlockedWithViewer(`$${i++}`, 'itineraries.user_id'));
      values.push(filters.viewerId);
    }

    return { conditions, values, nextIndex: i };
  }

  async findByFilters(filters) {
    const { conditions, values, nextIndex } = this.buildFilters(filters);
    const whereClause = `WHERE ${conditions.join(" AND ")}`;
    const offset = (filters.page - 1) * filters.limit;

    const orderBy = Object.hasOwn(ORDER_BY_SORT_OPTION, filters.sortBy)
      ? ORDER_BY_SORT_OPTION[filters.sortBy]
      : DEFAULT_ORDER_BY;

    // The id breaks ties (same date, no likes yet): Postgres returns tied rows in any order,
    // and with OFFSET the next page could repeat or skip a trip.
    const query = `
            SELECT itineraries.*
            FROM itineraries
            JOIN users ON itineraries.user_id = users.id
            ${whereClause}
            ${orderBy}, itineraries.id
            LIMIT $${nextIndex} OFFSET $${nextIndex + 1}
        `;

    const result = await client.query(query, [...values, filters.limit, offset]);
    return result.rows.map(Itinerary.fromDb);
  }

  async countByFilters(filters) {
    const { conditions, values } = this.buildFilters(filters);
    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    const result = await client.query(
      `SELECT COUNT(*) AS total FROM itineraries JOIN users ON itineraries.user_id = users.id ${whereClause}`,
      values
    );

    return parseInt(result.rows[0].total, 10);
  }

  async getFeedByUserId(userId, limit = 20, offset = 0) {
    const query = `
      SELECT i.*, u.username, u.avatar_url, u.role AS user_role
      FROM itineraries i
      JOIN user_followers uf ON i.user_id = uf.followed_id
      JOIN users u ON i.user_id = u.id
      WHERE uf.follower_id = $1
        AND i.is_public = true
        AND u.role != 'test'
      ORDER BY i.created_at DESC
      LIMIT $2 OFFSET $3
    `;
    const result = await client.query(query, [userId, limit, offset]);
    return result.rows.map(row => {
      const itinerary = Itinerary.fromDb(row);
      itinerary.addUser({ id: row.user_id, username: row.username, avatarUrl: row.avatar_url, role: row.user_role });
      return itinerary;
    });
  }

  async getFeedCountByUserId(userId) {
    const result = await client.query(
      `SELECT COUNT(*) AS total
       FROM itineraries i
       JOIN user_followers uf ON i.user_id = uf.followed_id
       JOIN users u ON i.user_id = u.id
       WHERE uf.follower_id = $1 AND i.is_public = true AND u.role != 'test'`,
      [userId]
    );
    return parseInt(result.rows[0].total, 10);
  }
}
