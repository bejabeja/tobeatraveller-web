import { getContentLanguage } from "../utils/apiConfig.js";
import { countryName } from "../utils/constants/countries.js";
import { guessPlaceCategory } from "../utils/placeCategoryGuess.js";

const GEOAPIFY_AUTOCOMPLETE_URL = "https://api.geoapify.com/v1/geocode/autocomplete";
const GEOAPIFY_REVERSE_URL = "https://api.geoapify.com/v1/geocode/reverse";
// Always English, whatever the app's language: the place's name is saved with the trip and the API
// searches, groups and counts destinations by that text, so "Sevilla" and "Seville" would be two.
const PLACE_NAMES_LANGUAGE = "en";

const autocomplete = async (query, { apiKey, type, bias } = {}) => {
    const params = new URLSearchParams({
        text: query,
        apiKey,
        limit: 5,
        lang: PLACE_NAMES_LANGUAGE,
    });

    if (type) params.set("type", type);
    if (bias) params.set("bias", `proximity:${bias.lon},${bias.lat}`);

    const response = await fetch(`${GEOAPIFY_AUTOCOMPLETE_URL}?${params}`);
    if (!response.ok) return [];

    const data = await response.json();
    return data.features ?? [];
};

// The name is saved in English, but the country people read is in their language
// ("Asturias, España"): the API reads the country of a label in any language of the app.
const countryShown = (p) => {
    const code = p.country_code?.toUpperCase();
    const name = code && countryName(code, getContentLanguage());
    return name && name !== code ? name : p.country;
};

const withCountryShown = (formatted, p) => {
    if (!formatted || !p.country || !formatted.endsWith(p.country)) return formatted;
    return `${formatted.slice(0, -p.country.length)}${countryShown(p)}`;
};

// A place found by its own name (a national park, a beach) rather than a town or a region.
const NAMED_PLACE_RESULT_TYPE = "amenity";

// A street, an address, or a café, a bus stop or a shop that only shares the name: not a place
// to travel to. A campsite or a park on a main road is one, so having a street is not enough.
const NOT_A_DESTINATION_RESULT_TYPES = ["street", "building", "postcode"];
const BUSINESS_CATEGORY_FAMILIES = ["catering", "commercial", "public_transport", "service", "office", "healthcare", "education", "parking", "rental"];
const isBusiness = (category) => category.split(";").every((oneCategory) => BUSINESS_CATEGORY_FAMILIES.includes(oneCategory.split(".")[0]));
const isNotADestination = ({ properties }) =>
    NOT_A_DESTINATION_RESULT_TYPES.includes(properties.result_type) || Boolean(properties.category && isBusiness(properties.category));

const mapDestination = (feature) => {
    const p = feature.properties;
    const isNamedPlace = p.result_type === NAMED_PLACE_RESULT_TYPE && p.name;
    return {
        name: isNamedPlace ? p.name : p.city ?? p.county ?? p.state ?? p.country ?? p.name,
        country: p.country,
        label: withCountryShown(p.formatted, p),
        coordinates: { lat: p.lat, lon: p.lon },
    };
};

const mapPlace = (feature) => {
    const p = feature.properties;
    const name = p.name ?? p.formatted;
    return {
        name,
        label: p.formatted,
        coordinates: { lat: p.lat, lon: p.lon },
        suggestedCategory: guessPlaceCategory({ name, mapCategory: p.category }),
    };
};

// Reverse geocoding a device's exact GPS position returns the most precise
// feature at that point (a full street address), but a destination field
// expects city-level granularity: build the label from the city/country
// only, never the street-level `formatted` string, regardless of what the
// API returns (data minimization: don't surface an exact home address).
const mapCityLevel = (feature) => {
    const p = feature.properties;
    const name = p.city ?? p.county ?? p.state ?? p.country ?? p.name;
    return {
        name,
        country: p.country,
        label: [name, p.country && countryShown(p)].filter(Boolean).join(", "),
        coordinates: { lat: p.lat, lon: p.lon },
    };
};

// Some 25 km: a region is given as such and as a place, each with its own centre.
const SAME_PLACE_DEGREES = 0.25;

const areClose = (one, other) =>
    Math.abs(one.lat - other.lat) < SAME_PLACE_DEGREES && Math.abs(one.lon - other.lon) < SAME_PLACE_DEGREES;

// Two with the same label cannot be told apart, however far they are: a city and its province.
const isSameDestination = (one, other) =>
    one.label === other.label ||
    (one.name === other.name && one.country === other.country && areClose(one.coordinates, other.coordinates));

// The same place is offered once, with its plainest label: "Asturias, España" and not "Asturias, AS, España".
const withoutRepeated = (destinations) => destinations.reduce((kept, destination) => {
    const index = kept.findIndex((other) => isSameDestination(other, destination));
    if (index === -1) return [...kept, destination];
    if (destination.label.length >= kept[index].label.length) return kept;
    return kept.map((other, position) => (position === index ? destination : other));
}, []);

export const searchDestinations = async (query, { apiKey, bias } = {}) => {
    const features = await autocomplete(query, { apiKey, bias });
    return withoutRepeated(features.filter((feature) => !isNotADestination(feature)).map(mapDestination));
};

export const searchPOIs = async (query, { apiKey, bias } = {}) => {
    const features = await autocomplete(query, { apiKey, type: "amenity", bias });
    return features.map(mapPlace);
};

export const reverseGeocode = async ({ lat, lon, apiKey }) => {
    const params = new URLSearchParams({ lat, lon, apiKey, lang: PLACE_NAMES_LANGUAGE, limit: 1 });
    const response = await fetch(`${GEOAPIFY_REVERSE_URL}?${params}`);
    if (!response.ok) return null;

    const data = await response.json();
    const [feature] = data.features ?? [];
    return feature ? mapCityLevel(feature) : null;
};
