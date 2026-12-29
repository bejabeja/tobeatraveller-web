import { getContentLanguage } from "../utils/apiConfig.js";
import { countryName } from "../utils/constants/countries.js";
import { TRAVEL_AREAS } from "../utils/constants/travelAreas.js";
import { normalizeSearchText } from "../utils/normalizeSearchText.js";
import { guessPlaceCategory } from "../utils/placeCategoryGuess.js";

const GEOAPIFY_AUTOCOMPLETE_URL = "https://api.geoapify.com/v1/geocode/autocomplete";
const GEOAPIFY_REVERSE_URL = "https://api.geoapify.com/v1/geocode/reverse";
// The name of a destination is saved in English, whatever the app's language: the API groups and counts
// destinations by that text, so "Sevilla" and "Seville" would be two. Its label is in the person's.
const SAVED_LANGUAGE = "en";
const appLanguage = () => getContentLanguage()?.split("-")[0] ?? SAVED_LANGUAGE;
const languagesToAsk = () => [...new Set([SAVED_LANGUAGE, appLanguage()])];

const autocomplete = async (query, { apiKey, type, bias, language }) => {
    const params = new URLSearchParams({
        text: query,
        apiKey,
        limit: 5,
        lang: language,
    });

    if (type) params.set("type", type);
    if (bias) params.set("bias", `proximity:${bias.lon},${bias.lat}`);

    const response = await fetch(`${GEOAPIFY_AUTOCOMPLETE_URL}?${params}`);
    if (!response.ok) return [];

    const data = await response.json();
    return data.features ?? [];
};

// The country as the app names it, which is how the API knows it: the map says "Estados Unidos de América".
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
        label: withCountryShown(p.formatted, p),
        coordinates: { lat: p.lat, lon: p.lon },
        suggestedCategory: guessPlaceCategory({ name, mapCategory: p.category }),
    };
};

// Reverse geocoding a device's exact GPS position returns the most precise
// feature at that point (a full street address), but a destination field
// expects city-level granularity: build the label from the city/country
// only, never the street-level `formatted` string, regardless of what the
// API returns (data minimization: don't surface an exact home address).
const cityLevelName = (p) => p.city ?? p.county ?? p.state ?? p.country ?? p.name;

const mapCityLevel = (feature, shownFeature) => {
    const p = feature.properties;
    return {
        name: cityLevelName(p),
        country: p.country,
        label: [cityLevelName(shownFeature.properties), p.country && countryShown(p)].filter(Boolean).join(", "),
        coordinates: { lat: p.lat, lon: p.lon },
    };
};

// Some 50 km: a region is given as such and as a place, and a city as itself and as its province,
// each with its own centre.
const SAME_PLACE_DEGREES = 0.5;

const areClose = (one, other) =>
    Math.abs(one.lat - other.lat) < SAME_PLACE_DEGREES && Math.abs(one.lon - other.lon) < SAME_PLACE_DEGREES;

// Two with the same label cannot be told apart, however far they are: a city and its province.
const isSameDestination = (one, other) =>
    one.label === other.label ||
    (one.name === other.name && one.country === other.country && areClose(one.coordinates, other.coordinates));

// The same place is offered once, with its plainest label ("Asturias, España" and not "Asturias, AS, España")
// and where the best match is: the city, not the middle of its province.
const withoutRepeated = (destinations) => destinations.reduce((kept, destination) => {
    const index = kept.findIndex((other) => isSameDestination(other, destination));
    if (index === -1) return [...kept, destination];
    if (destination.label.length >= kept[index].label.length) return kept;
    return kept.map((other, position) => (position === index ? { ...other, label: destination.label } : other));
}, []);

const MIN_AREA_QUERY_LENGTH = 3;
// "Costa" alone is in the name of a dozen: the rest of the results need their place too.
const MAX_AREAS = 4;

// By the start of any of its words, in any language: "brava" finds "Costa Brava".
const isNamedLike = (query) => ({ name, names = {} }) =>
    [name, ...Object.values(names)].some((oneName) => ` ${normalizeSearchText(oneName)}`.includes(` ${query}`));

const mapTravelArea = ({ name, names = {}, countryCode, lat, lon }) => {
    const language = appLanguage();
    const shownName = names[language] ?? name;
    const shownCountry = countryName(countryCode, language);
    return {
        name,
        country: countryName(countryCode, SAVED_LANGUAGE),
        label: shownName === shownCountry ? shownCountry : `${shownName}, ${shownCountry}`,
        coordinates: { lat, lon },
    };
};

const findTravelAreas = (text) => {
    const query = normalizeSearchText(text).trim();
    if (query.length < MIN_AREA_QUERY_LENGTH) return [];
    return TRAVEL_AREAS.filter(isNamedLike(query)).slice(0, MAX_AREAS).map(mapTravelArea);
};

const isSamePoint = (one, other) => one.properties.lat === other.properties.lat && one.properties.lon === other.properties.lon;

// Asked in both languages: what people read comes from theirs, and what is saved from the English one.
const findOnTheMap = async (query, { apiKey, bias }) => {
    const [savedFeatures, shownFeatures] = await Promise.all(languagesToAsk()
        .map((oneLanguage) => autocomplete(query, { apiKey, bias, language: oneLanguage })));
    const features = shownFeatures?.length ? shownFeatures : savedFeatures;
    return features.filter((feature) => !isNotADestination(feature)).map((feature) => {
        const savedFeature = savedFeatures.find((other) => isSamePoint(other, feature)) ?? feature;
        const { name, country } = mapDestination(savedFeature);
        return { ...mapDestination(feature), name, country };
    });
};

export const searchDestinations = async (query, { apiKey, bias } = {}) => {
    const areas = findTravelAreas(query);
    const isListedArea = ({ name, country }) => areas.some((area) => area.name === name && area.country === country);
    const found = await findOnTheMap(query, { apiKey, bias });
    return [...areas, ...withoutRepeated(found.filter((destination) => !isListedArea(destination)))];
};

export const searchPOIs = async (query, { apiKey, bias } = {}) => {
    const features = await autocomplete(query, { apiKey, type: "amenity", bias, language: appLanguage() });
    return features.map(mapPlace);
};

const reverse = async ({ lat, lon, apiKey, language }) => {
    const params = new URLSearchParams({ lat, lon, apiKey, lang: language, limit: 1 });
    const response = await fetch(`${GEOAPIFY_REVERSE_URL}?${params}`);
    if (!response.ok) return null;

    const data = await response.json();
    return data.features?.[0] ?? null;
};

export const reverseGeocode = async ({ lat, lon, apiKey }) => {
    const [feature, shownFeature] = await Promise.all(languagesToAsk()
        .map((oneLanguage) => reverse({ lat, lon, apiKey, language: oneLanguage })));
    return feature ? mapCityLevel(feature, shownFeature ?? feature) : null;
};
