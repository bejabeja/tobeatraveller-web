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
const PLACE_SEARCH_RADIUS_METERS = 40000;
// Below this Geoapify is guessing: a name it did not find comes back as some other
// viewpoint or a street nearby, with a confidence of 0.
const MIN_PLACE_CONFIDENCE = 0.8;

export class GeoapifyService {
    constructor(apiKey = process.env.GEOAPIFY_API_KEY) {
        this.apiKey = apiKey;
    }

    async findCampsiteNear({ lat, lon }) {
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
        const named = features.map((feature) => feature.properties).find((properties) => properties?.name);
        return named ? { name: named.name, label: named.formatted ?? named.name, lat: named.lat, lon: named.lon } : null;
    }

    async findPlaceNear({ name, lat, lon }) {
        if (!this.apiKey || !name) return null;

        const url = new URL(GEOCODE_URL);
        url.searchParams.set('text', name);
        url.searchParams.set('filter', `circle:${lon},${lat},${PLACE_SEARCH_RADIUS_METERS}`);
        url.searchParams.set('bias', `proximity:${lon},${lat}`);
        url.searchParams.set('limit', '1');
        url.searchParams.set('format', 'json');
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { results = [] } = await response.json();
        const [best] = results;
        return best && best.rank?.confidence >= MIN_PLACE_CONFIDENCE ? { lat: best.lat, lon: best.lon } : null;
    }

    // The km of the drive by road through the stops, in order; null when there is no road between them.
    async drivingKm(waypoints) {
        if (!this.apiKey) return null;

        const url = new URL(ROUTING_URL);
        url.searchParams.set('waypoints', waypoints.map(({ lat, lon }) => `${lat},${lon}`).join('|'));
        url.searchParams.set('mode', 'drive');
        url.searchParams.set('apiKey', this.apiKey);

        const response = await fetch(url.toString(), { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Geoapify answered ${response.status}`);

        const { features = [] } = await response.json();
        const meters = features[0]?.properties?.distance;
        return Number.isFinite(meters) ? meters / METERS_PER_KM : null;
    }
}
