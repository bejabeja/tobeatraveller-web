const PLACES_URL = 'https://api.geoapify.com/v2/places';
const CAMPSITE_CATEGORIES = 'camping.camp_site,camping.caravan_site';
const CAMPSITE_SEARCH_RADIUS_METERS = 30000;
// A few results: the nearest ones on the map can have no name, and an unnamed one is no use.
const CAMPSITE_CANDIDATES = 5;
const REQUEST_TIMEOUT_MS = 5000;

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
}
