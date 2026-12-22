const WIKIDATA_API_URL = 'https://www.wikidata.org/w/api.php';
// Wikimedia limits clients that do not say who they are.
const USER_AGENT = 'ToBeATraveller/1.0 (https://tobeatraveller.com)';
const REQUEST_TIMEOUT_MS = 4000;
const ENTITIES_TO_CONSIDER = 3;
const COORDINATES_PROPERTY = 'P625';

export const claimValue = (entity, property) => entity?.claims?.[property]?.[0]?.mainsnak?.datavalue?.value;

export const coordinatesOf = (entity) => {
    const coordinates = claimValue(entity, COORDINATES_PROPERTY);
    return coordinates ? { latitude: coordinates.latitude, longitude: coordinates.longitude } : null;
};

export const wikimediaGet = async (url, params) => {
    const requestUrl = new URL(url);
    Object.entries({ ...params, format: 'json' }).forEach(([key, value]) => requestUrl.searchParams.set(key, value));
    const response = await fetch(requestUrl.toString(), {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Wikimedia answered ${response.status}`);
    return response.json();
};

// The Wikidata entries that go by this name, the best match first, with their claims and the
// Wikipedia articles about them.
export const wikidataEntriesNamed = async (name, language) => {
    const { search = [] } = await wikimediaGet(WIKIDATA_API_URL, {
        action: 'wbsearchentities', search: name, language, uselang: language, limit: String(ENTITIES_TO_CONSIDER),
    });
    if (search.length === 0) return [];
    const ids = search.map((result) => result.id);
    const { entities = {} } = await wikimediaGet(WIKIDATA_API_URL, {
        action: 'wbgetentities', ids: ids.join('|'), props: 'claims|sitelinks',
    });
    return ids.map((id) => entities[id]).filter(Boolean);
};
