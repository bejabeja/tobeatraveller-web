const PLACES_URL = 'https://api.geoapify.com/v2/places';
const GEOCODE_URL = 'https://api.geoapify.com/v1/geocode/search';
const ROUTING_URL = 'https://api.geoapify.com/v1/routing';
const METERS_PER_KM = 1000;
const CAMPSITE_CATEGORIES = 'camping.camp_site,camping.caravan_site';
const CAMPSITE_SEARCH_RADIUS_METERS = 30000;
// A few results: the nearest ones on the map can have no name, and an unnamed one is no use.
const CAMPSITE_CANDIDATES = 5;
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
// A street that has the name the model gave ("Ruta de los Molinos") is not the place.
const NOT_A_PLACE_RESULT_TYPES = ['street', 'postcode'];
const CAR_PARK_CATEGORY = 'parking.cars';
const CAR_PARK_SEARCH_RADIUS_METERS = 15000;
// What the router answers when a stop has no road next to it (a peak, the middle of a park).
const NO_ROAD_NEARBY_STATUS = 400;
// The model invents small businesses it cannot remember by name ("Quesería La Cabra"): it is given
// the real ones on the map to choose from.
const LOCAL_PRODUCER_CATEGORIES = 'production.cheese,production.winery,production.brewery,production.pottery';
const LOCAL_PRODUCER_CANDIDATES = 40;
const LOCAL_PRODUCERS_KEPT = 20;
// A search over a wide area takes from 2 to more than 20 s: past this the route is planned without
// the list rather than keep the traveler waiting.
const LOCAL_PRODUCERS_TIMEOUT_MS = 8000;
// Anyone can edit the map, and the names go into what the model is told: a name longer than any
// real producer's, or over several lines, is left out.
const LOCAL_PRODUCER_NAME_MAX_LENGTH = 80;
const LINE_BREAK = /[\r\n]/;

// Many places to sleep are only called "Área de autocaravanas": the town says which one it is.
const nameWithItsTown = ({ name, city, town, village }) => {
    const placeTown = city ?? town ?? village;
    return placeTown && !name.toLowerCase().includes(placeTown.toLowerCase()) ? `${name}, ${placeTown}` : name;
};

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
        const forAVanNearby = features.map((feature) => feature.properties).filter((properties) => properties?.name && !TENT_ONLY_SPOT.test(properties.name));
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

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(LOCAL_PRODUCERS_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const producersByName = new Map();
        for (const { properties } of features) {
            const name = properties?.name?.trim();
            if (!name || name.length > LOCAL_PRODUCER_NAME_MAX_LENGTH || LINE_BREAK.test(name) || producersByName.has(name)) continue;
            producersByName.set(name, { name, lat: properties.lat, lon: properties.lon });
        }
        return [...producersByName.values()].slice(0, LOCAL_PRODUCERS_KEPT);
    }

    // The km of the drive by road through the stops, in order; null when there is no road between them.
    // A stop with no road next to it (a peak, a beach down a path) is reached from the car park
    // nearest to it, where the van is left, instead of giving up on the whole drive.
    async drivingKm(waypoints) {
        if (!this.apiKey) return null;

        const response = await this._route(waypoints);
        if (response.status === NO_ROAD_NEARBY_STATUS) {
            const nearRoads = await Promise.all(waypoints.map(async (waypoint) => (await this._carParkNear(waypoint).catch(() => null)) ?? waypoint));
            const retried = await this._route(nearRoads);
            return retried.status === NO_ROAD_NEARBY_STATUS ? null : this._routeKm(retried);
        }
        return this._routeKm(response);
    }

    _route(waypoints) {
        const url = new URL(ROUTING_URL);
        url.searchParams.set('waypoints', waypoints.map(({ lat, lon }) => `${lat},${lon}`).join('|'));
        url.searchParams.set('mode', 'drive');
        url.searchParams.set('apiKey', this.apiKey);
        return fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    }

    async _routeKm(response) {
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const meters = features[0]?.properties?.distance;
        return Number.isFinite(meters) ? meters / METERS_PER_KM : null;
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
