import { getContentLanguage } from "./apiConfig.js";
import { COUNTRY_NAMES } from "./constants/countries.js";
import { PLACE_NAMES, TRAVEL_AREAS } from "./constants/travelAreas.js";

const SAVED_LANGUAGE = "en";
const LEADING_POSTCODE = /^\d[\d-]*\s+/;

const NAMES_BY_SAVED_NAME = new Map([
    ...Object.values(COUNTRY_NAMES).map((names) => [names.en, names]),
    ...Object.entries(PLACE_NAMES),
    ...TRAVEL_AREAS.map(({ name, names = {} }) => [name, names]),
]);

// An official route read in Catalan comes with its Spanish translation, so its place is named in Spanish.
const NAMES_BY_SPANISH_NAME = new Map([...NAMES_BY_SAVED_NAME]
    .filter(([, names]) => names.es)
    .map(([savedName, names]) => [names.es, { [SAVED_LANGUAGE]: savedName, ...names }]));

const namesOf = (name) => NAMES_BY_SAVED_NAME.get(name) ?? NAMES_BY_SPANISH_NAME.get(name);

const baseLanguage = (language) => language?.split("-")[0] ?? SAVED_LANGUAGE;

// A country as it is saved, in English, in the reader's language.
export const countryShown = (country, language = getContentLanguage()) =>
    NAMES_BY_SAVED_NAME.get(country)?.[baseLanguage(language)] ?? country;

// The name to show of a place that is saved with its name in English: in the reader's language if
// it is a known one, or else as whoever chose it read it, which is how its label begins.
export const placeName = (location, language = getContentLanguage()) => {
    const { name, label } = location ?? {};
    if (!name) return "";
    const shownLanguage = baseLanguage(language);
    const names = namesOf(name);
    if (names) return names[shownLanguage] ?? name;
    if (shownLanguage === SAVED_LANGUAGE || !label) return name;
    return label.split(",")[0].replace(LEADING_POSTCODE, "").trim() || name;
};
