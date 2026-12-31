import { v4 as uuidv4 } from 'uuid';

const PEOPLE = 2;
const CURRENCY = 'EUR';
const VEHICLE_TYPE = 'camper_van';
const TRANSLATION_LANGUAGE = 'es';

const idOf = (prefix, number) => `${prefix}0000002-0000-0000-0000-${String(number).padStart(12, '0')}`;
const STOPS_PER_ROUTE = 100;

export const routeId = (route) => idOf('a', route.number);
const stopNumber = (route, index) => route.number * STOPS_PER_ROUTE + index + 1;

async function insertRoute(client, route, position) {
    const { rows: [account] } = await client.query('SELECT id FROM users WHERE username = $1', [route.account]);
    if (!account) throw new Error(`The account ${route.account} does not exist`);

    // Explore shows the newest first: a minute less for each route keeps them in the order of the list.
    await client.query(
        `INSERT INTO itineraries (
            id, user_id, title, description, location_name, location_label, latitude, longitude,
            location_country_code, start_date, end_date, total_days, photo_url, photo_credit, budget,
            currency, number_of_people, category, is_public, vehicle_type, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,NULL,true,$18, NOW() - $19 * INTERVAL '1 minute')`,
        [
            routeId(route), account.id, route.title, route.description, route.locationName, route.locationLabel,
            route.latitude, route.longitude, route.countryCode, route.startDate, route.endDate, route.totalDays,
            route.photoUrl, JSON.stringify(route.photoCredit), route.budget, CURRENCY, PEOPLE, VEHICLE_TYPE, position,
        ]
    );
    await client.query(
        `INSERT INTO itinerary_translations (itinerary_id, language, title, description, location_name, location_label)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
            routeId(route), TRANSLATION_LANGUAGE, route.spanish.title, route.spanish.description,
            route.spanish.locationName, route.spanish.locationLabel,
        ]
    );
}

// One place for each point of the map: a second night at the same campsite, or a stop another
// trip already has, uses the place that is there.
async function placeIdOf(client, stop, newPlaceId) {
    await client.query(
        `INSERT INTO places (id, title, label, latitude, longitude, category) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (latitude, longitude) WHERE (latitude != 0 OR longitude != 0) DO NOTHING`,
        [newPlaceId, stop.title, stop.label, stop.latitude, stop.longitude, stop.category]
    );
    const { rows: [place] } = await client.query(
        'SELECT id FROM places WHERE latitude = $1 AND longitude = $2',
        [stop.latitude, stop.longitude]
    );
    return place.id;
}

async function insertStops(client, route) {
    const stopsInDay = new Map();
    for (const [index, stop] of route.stops.entries()) {
        const number = stopNumber(route, index);
        const placeId = await placeIdOf(client, stop, idOf('b', number));
        const orderInDay = stopsInDay.get(stop.day) ?? 0;
        stopsInDay.set(stop.day, orderInDay + 1);

        await client.query(
            `INSERT INTO itinerary_places (id, itinerary_id, place_id, order_index, day_number, description)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [idOf('c', number), routeId(route), placeId, orderInDay, stop.day, stop.description]
        );
        await client.query(
            `INSERT INTO itinerary_place_translations (itinerary_place_id, language, title, description)
             VALUES ($1,$2,$3,$4)`,
            [idOf('c', number), TRANSLATION_LANGUAGE, stop.spanish.title, stop.spanish.description]
        );
    }
}

async function updateRoute(client, route) {
    await client.query(
        `UPDATE itineraries SET title = $2, description = $3, location_name = $4, location_label = $5,
            latitude = $6, longitude = $7 WHERE id = $1`,
        [
            routeId(route), route.title, route.description, route.locationName, route.locationLabel,
            route.latitude, route.longitude,
        ]
    );
    await client.query(
        `UPDATE itinerary_translations SET title = $3, description = $4, location_name = $5, location_label = $6
         WHERE itinerary_id = $1 AND language = $2`,
        [
            routeId(route), TRANSLATION_LANGUAGE, route.spanish.title, route.spanish.description,
            route.spanish.locationName, route.spanish.locationLabel,
        ]
    );
}

async function updateStops(client, route) {
    for (const [index, stop] of route.stops.entries()) {
        const stopId = idOf('c', stopNumber(route, index));
        // The place of before may be in other trips, so a stop that moves gets a place of its own.
        const placeId = await placeIdOf(client, stop, uuidv4());

        const { rowCount } = await client.query(
            'UPDATE itinerary_places SET place_id = $3, description = $4 WHERE id = $1 AND itinerary_id = $2',
            [stopId, routeId(route), placeId, stop.description]
        );
        if (rowCount === 0) throw new Error(`${route.title}: the stop ${stop.title} is no longer there`);
        await client.query(
            `UPDATE itinerary_place_translations SET title = $3, description = $4
             WHERE itinerary_place_id = $1 AND language = $2`,
            [stopId, TRANSLATION_LANGUAGE, stop.spanish.title, stop.spanish.description]
        );
    }
}

// Everything or nothing. Without `save` it is all tried and then undone, to see that it works before
// it reaches the web.
async function inTransaction(client, save, work) {
    await client.query('BEGIN');
    try {
        const result = await work();
        await client.query(save ? 'COMMIT' : 'ROLLBACK');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    }
}

async function isThere(client, route) {
    const { rows } = await client.query('SELECT 1 FROM itineraries WHERE id = $1', [routeId(route)]);
    return rows.length > 0;
}

export async function insertVanRoutes(client, routes, { save }) {
    return inTransaction(client, save, async () => {
        const added = [];
        const skipped = [];
        for (const [position, route] of routes.entries()) {
            if (await isThere(client, route)) {
                skipped.push(route.spanish.title);
                continue;
            }
            await insertRoute(client, route, position);
            await insertStops(client, route);
            added.push(route.spanish.title);
        }
        return { added, skipped };
    });
}

// Brings the texts and the places of the routes that are already there up to date with the list.
export async function updateVanRoutes(client, routes, { save }) {
    return inTransaction(client, save, async () => {
        const updated = [];
        const skipped = [];
        for (const route of routes) {
            if (!await isThere(client, route)) {
                skipped.push(route.spanish.title);
                continue;
            }
            await updateRoute(client, route);
            await updateStops(client, route);
            updated.push(route.spanish.title);
        }
        return { updated, skipped };
    });
}
