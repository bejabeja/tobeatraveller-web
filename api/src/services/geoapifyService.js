import { estimatedRoadKm } from '../utils/dayDrivingDistance.js';
import { logger } from '../utils/logger.js';
import { simplifyPath } from '../utils/simplifyPath.js';

const PLACES_URL = 'https://api.geoapify.com/v2/places';
const GEOCODE_URL = 'https://api.geoapify.com/v1/geocode/search';
const ROUTING_URL = 'https://api.geoapify.com/v1/routing';
const METERS_PER_KM = 1000;
const CAMPSITE_CATEGORIES = 'camping.camp_site,camping.caravan_site';
const CAMPSITE_SEARCH_RADIUS_METERS = 30000;
// Several results: the nearest ones on the map can have no name, or be for a tent, as the ones in
// the mountains around the Ruta del Cares.
const CAMPSITE_CANDIDATES = 20;
const REQUEST_TIMEOUT_MS = 5000;
// The model puts a place it names a few km off (the Lagos de Covadonga about 15 km south):
// it is looked for by that name around where it was put, never farther than this.
const PLACE_SEARCH_RADIUS_KM = 40;
// Below this Geoapify is guessing: a name it did not find comes back as some other
// viewpoint or a street nearby, with a confidence of 0.
const MIN_PLACE_CONFIDENCE = 0.8;
// What the map tags as a campsite also counts a pitch for one tent on a mountain path.
// "tienda" alone would also pass over a campsite called "La Tienda".
const TENT_ONLY_SPOT = /\b(?:tent|emergency|emergencia|bivouac|vivac)\b|tiendas? de campaña/i;
// The map keeps some closed ones, with it in the name: "Camping Mare Nostrum (inoperante)".
const CLOSED_CAMPSITE = /\b(?:inoperante|cerrado|abandonado|closed|abandoned|fermé|chiuso|geschlossen|encerrado)(?!\p{L})/iu;
// A street that has the name the model gave ("Ruta de los Molinos") is not the place.
const NOT_A_PLACE_RESULT_TYPES = ['street', 'postcode'];
const CAR_PARK_CATEGORY = 'parking.cars';
const CAR_PARK_SEARCH_RADIUS_METERS = 15000;
// What the router answers when a stop has no road next to it (a peak, the middle of a park).
const NO_ROAD_NEARBY_STATUS = 400;
// A place in the middle of a gorge can have its nearest road on the other side of the mountains: the
// Ruta del Cares made a day of about 35 km one of 225. A drive this many times longer than expected
// goes there, and is estimated instead. The roads over the Pyrenees are about twice as long.
const WRONG_ROAD_TIMES_LONGER = 3;
const WRONG_ROAD_MIN_KM = 60;
// The free plan takes 5 requests a second.
const ROADS_ASKED_AT_ONCE = 4;
// Whoever opened the map is waiting: a trip of many stops is left for later from here on.
const ROADS_TIME_LIMIT_MS = 8000;
// The model invents small businesses it cannot remember by name ("Quesería La Cabra"): it is given
// the real ones on the map to choose from.
// What each one is, for the AI: from the name alone it said a brewery made honey.
const LOCAL_PRODUCER_KINDS = {
    'production.cheese': 'cheese dairy',
    'production.winery': 'winery',
    'production.brewery': 'brewery',
    'production.pottery': 'pottery',
};
const LOCAL_PRODUCER_CATEGORIES = Object.keys(LOCAL_PRODUCER_KINDS).join(',');
const LOCAL_PRODUCER_CANDIDATES = 40;
const LOCAL_PRODUCERS_KEPT = 20;
// The coves and lighthouses the model names are often invented ("Cala del Pinar" near Cartagena,
// in the sea): it is given real ones too. Castles and sights take the map more than 10 s.
const SEASIDE_CATEGORIES = 'beach,man_made.lighthouse';
const LIGHTHOUSE_CATEGORY = 'man_made.lighthouse';
const SEASIDE_CANDIDATES = 200;
const SEASIDE_PLACES_KEPT = 40;
// A search over a wide area takes from 2 to more than 20 s: past this the route is planned without
// the list rather than keep the traveler waiting.
const WIDE_SEARCH_TIMEOUT_MS = 8000;
// Anyone can edit the map, and the names go into what the model is told: a name longer than any
// real place's, or over several lines, is left out.
const NAME_FOR_THE_AI_MAX_LENGTH = 80;
const LINE_BREAK = /[\r\n]/;
const isNameForTheAI = (name) => Boolean(name) && name.length <= NAME_FOR_THE_AI_MAX_LENGTH && !LINE_BREAK.test(name);

// Many places to sleep are only called "Área de autocaravanas": the town says which one it is.
const nameWithItsTown = ({ name, city, town, village }) => {
    const placeTown = city ?? town ?? village;
    return placeTown && !name.toLowerCase().includes(placeTown.toLowerCase()) ? `${name}, ${placeTown}` : name;
};

const isAWrongRoad = (km, expectedKm) => km > WRONG_ROAD_MIN_KM && km > expectedKm * WRONG_ROAD_TIMES_LONGER;
const expectedKmBetween = (waypoints) => estimatedRoadKm(waypoints.map(({ lat, lon }) => ({ latitude: lat, longitude: lon })));

export class GeoapifyService {
    constructor(apiKey = process.env.GEOAPIFY_API_KEY) {
        this.apiKey = apiKey;
    }

    // The nearest one, other than those named in alreadyUsed when another is near enough: a route
    // moves on to a new place to sleep each night.
    async findCampsiteNear({ lat, lon, alreadyUsed = [] }) {
        if (!this.apiKey) return null;

        const url = new URL(PLACES_URL);
        url.searchParams.set('categories', CAMPSITE_CATEGORIES);
        url.searchParams.set('filter', `circle:${lon},${lat},${CAMPSITE_SEARCH_RADIUS_METERS}`);
        url.searchParams.set('bias', `proximity:${lon},${lat}`);
        url.searchParams.set('limit', String(CAMPSITE_CANDIDATES));
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const forAVanNearby = features.map((feature) => feature.properties).filter((properties) => properties?.name && !TENT_ONLY_SPOT.test(properties.name) && !CLOSED_CAMPSITE.test(properties.name));
        const forAVan = forAVanNearby.find((properties) => !alreadyUsed.includes(nameWithItsTown(properties))) ?? forAVanNearby[0];
        if (!forAVan) return null;
        return { name: nameWithItsTown(forAVan), label: forAVan.formatted ?? forAVan.name, lat: forAVan.lat, lon: forAVan.lon };
    }

    async findPlaceNear({ name, lat, lon, radiusKm = PLACE_SEARCH_RADIUS_KM }) {
        if (!this.apiKey || !name) return null;

        const url = new URL(GEOCODE_URL);
        url.searchParams.set('text', name);
        url.searchParams.set('filter', `circle:${lon},${lat},${radiusKm * METERS_PER_KM}`);
        url.searchParams.set('bias', `proximity:${lon},${lat}`);
        url.searchParams.set('limit', '1');
        url.searchParams.set('format', 'json');
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { results = [] } = await response.json();
        const [best] = results;
        const isThePlace = best && best.rank?.confidence >= MIN_PLACE_CONFIDENCE && !NOT_A_PLACE_RESULT_TYPES.includes(best.result_type);
        return isThePlace ? { lat: best.lat, lon: best.lon } : null;
    }

    async findLocalProducersNear({ lat, lon, radiusKm }) {
        if (!this.apiKey) return [];

        const url = new URL(PLACES_URL);
        url.searchParams.set('categories', LOCAL_PRODUCER_CATEGORIES);
        url.searchParams.set('filter', `circle:${lon},${lat},${radiusKm * METERS_PER_KM}`);
        url.searchParams.set('limit', String(LOCAL_PRODUCER_CANDIDATES));
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(WIDE_SEARCH_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const producersByName = new Map();
        for (const { properties } of features) {
            const name = properties?.name?.trim();
            if (!isNameForTheAI(name) || producersByName.has(name)) continue;
            const category = Object.keys(LOCAL_PRODUCER_KINDS).find((candidate) => properties.categories?.includes(candidate));
            producersByName.set(name, { name, kind: LOCAL_PRODUCER_KINDS[category], lat: properties.lat, lon: properties.lon });
        }
        return [...producersByName.values()].slice(0, LOCAL_PRODUCERS_KEPT);
    }

    // Beaches, coves and lighthouses: the lighthouses and the best known first, those on Wikidata. A
    // name two of them share ("Playa Larga") is left out, as it does not say which one it is.
    async findSeasidePlacesNear({ lat, lon, radiusKm }) {
        if (!this.apiKey) return [];

        const url = new URL(PLACES_URL);
        url.searchParams.set('categories', SEASIDE_CATEGORIES);
        url.searchParams.set('conditions', 'named');
        url.searchParams.set('filter', `circle:${lon},${lat},${radiusKm * METERS_PER_KM}`);
        url.searchParams.set('limit', String(SEASIDE_CANDIDATES));
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(WIDE_SEARCH_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const named = features.map(({ properties }) => ({ ...properties, name: properties?.name?.trim() })).filter(({ name }) => isNameForTheAI(name));
        const timesNamed = new Map();
        named.forEach(({ name }) => timesNamed.set(name, (timesNamed.get(name) ?? 0) + 1));
        const howWellKnown = ({ categories, wiki_and_media: wiki }) => (categories?.includes(LIGHTHOUSE_CATEGORY) ? 1 : 0) + (wiki?.wikidata ? 1 : 0);
        return named
            .filter(({ name }) => timesNamed.get(name) === 1)
            .sort((first, second) => howWellKnown(second) - howWellKnown(first))
            .slice(0, SEASIDE_PLACES_KEPT)
            .map(({ name, categories, lat: placeLat, lon: placeLon }) => ({
                name, kind: categories?.includes(LIGHTHOUSE_CATEGORY) ? 'lighthouse' : 'beach', lat: placeLat, lon: placeLon,
            }));
    }

    // The km of the drive by road through the stops, in order; null when there is no road between them.
    // A stop with no road next to it (a peak, a beach down a path) is reached from the car park
    // nearest to it, where the van is left, instead of giving up on the whole drive.
    async drivingKm(waypoints) {
        if (!this.apiKey) return null;

        const response = await this._route(waypoints);
        if (response.status === NO_ROAD_NEARBY_STATUS) {
            const nearRoads = await this._nearestCarParks(waypoints);
            const retried = await this._route(nearRoads);
            return retried.status === NO_ROAD_NEARBY_STATUS ? null : this._routeKm(retried, nearRoads);
        }
        return this._routeKm(response, waypoints);
    }

    // The road of each drive ([from, to]) as [lat, lon] points; null for one with no road, or that
    // goes round the mountains to a road on the other side. Each is asked on its own (it costs the
    // same as all in one), so a stop with no road leaves the others with theirs. Undefined for one that
    // failed or there was no time for, to be asked later.
    async roadPaths(drives) {
        const paths = drives.map(() => undefined);
        if (!this.apiKey) return paths;

        const deadline = Date.now() + ROADS_TIME_LIMIT_MS;
        for (let start = 0; start < drives.length && Date.now() < deadline; start += ROADS_ASKED_AT_ONCE) {
            const asked = drives.slice(start, start + ROADS_ASKED_AT_ONCE);
            const answers = await Promise.allSettled(asked.map((drive) => this._roadPath(drive)));
            answers.forEach(({ status, value, reason }, position) => {
                if (status === 'fulfilled') paths[start + position] = value;
                else logger.warn(`Could not get a road: ${reason.message}`);
            });
        }
        return paths;
    }

    async _roadPath(drive) {
        let response = await this._route(drive);
        if (response.status === NO_ROAD_NEARBY_STATUS) {
            response = await this._route(await this._nearestCarParks(drive));
            if (response.status === NO_ROAD_NEARBY_STATUS) return null;
        }
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const { properties, geometry } = features[0] ?? {};
        // A line for each drive, each point as [lon, lat].
        const points = (geometry?.coordinates ?? []).flat().map(([lon, lat]) => [lat, lon]);
        if (points.length < 2 || isAWrongRoad(properties.distance / METERS_PER_KM, expectedKmBetween(drive))) return null;
        return simplifyPath(points);
    }

    _nearestCarParks(waypoints) {
        return Promise.all(waypoints.map(async (waypoint) => (await this._carParkNear(waypoint).catch(() => null)) ?? waypoint));
    }

    _route(waypoints) {
        const url = new URL(ROUTING_URL);
        url.searchParams.set('waypoints', waypoints.map(({ lat, lon }) => `${lat},${lon}`).join('|'));
        url.searchParams.set('mode', 'drive');
        url.searchParams.set('apiKey', this.apiKey);
        return fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    }

    async _routeKm(response, waypoints) {
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const { distance, legs = [] } = features[0]?.properties ?? {};
        if (!Number.isFinite(distance)) return null;
        const kmByAWrongRoad = legs.reduce((total, leg, index) => {
            const legKm = leg.distance / METERS_PER_KM;
            const expectedKm = expectedKmBetween(waypoints.slice(index, index + 2));
            return isAWrongRoad(legKm, expectedKm) ? total + legKm - expectedKm : total;
        }, 0);
        return distance / METERS_PER_KM - kmByAWrongRoad;
    }

    async _carParkNear({ lat, lon }) {
        const url = new URL(PLACES_URL);
        url.searchParams.set('categories', CAR_PARK_CATEGORY);
        url.searchParams.set('filter', `circle:${lon},${lat},${CAR_PARK_SEARCH_RADIUS_METERS}`);
        url.searchParams.set('bias', `proximity:${lon},${lat}`);
        url.searchParams.set('limit', '1');
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const carPark = features[0]?.properties;
        return carPark ? { lat: carPark.lat, lon: carPark.lon } : null;
    }
}
