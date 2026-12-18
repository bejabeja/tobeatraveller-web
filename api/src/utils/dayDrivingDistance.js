const EARTH_RADIUS_KM = 6371;
// Roads wind: a drive is about a third longer than the straight line between its stops.
const ROAD_DISTANCE_FACTOR = 1.3;
const KM_ROUNDING_STEP = 5;
const PLACES_IN_A_DRIVE = 2;

const DAY_DISTANCE_SENTENCES = {
    es: (day, km) => `Día ${day}: unos ${km} km.`,
    fr: (day, km) => `Jour ${day} : environ ${km} km.`,
    it: (day, km) => `Giorno ${day}: circa ${km} km.`,
    de: (day, km) => `Tag ${day}: etwa ${km} km.`,
};
const englishDayDistanceSentence = (day, km) => `Day ${day}: about ${km} km.`;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const hasCoordinates = (place) => Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude);

const straightLineKm = (from, to) => {
    const latitudeDelta = toRadians(to.latitude - from.latitude);
    const longitudeDelta = toRadians(to.longitude - from.longitude);
    const a = Math.sin(latitudeDelta / 2) ** 2
        + Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};

// What each day of a route drives through, its places in the order visited: from where the
// day before ended (the night's stop), then the day's stops. A day with a stop that has no
// coordinates, or with a single place and so no drive, is left out rather than guessed.
export const dayPaths = (places) => {
    const paths = new Map();
    let previousDayEnd = null;
    for (const day of new Set(places.map((place) => place.dayNumber))) {
        const stops = places.filter((place) => place.dayNumber === day);
        const path = previousDayEnd ? [previousDayEnd, ...stops] : stops;
        previousDayEnd = stops[stops.length - 1];
        if (path.length >= PLACES_IN_A_DRIVE && path.every(hasCoordinates)) paths.set(day, path);
    }
    return paths;
};

// For when the map cannot measure the drive.
export const estimatedRoadKm = (path) => ROAD_DISTANCE_FACTOR
    * path.slice(1).reduce((total, place, index) => total + straightLineKm(path[index], place), 0);

export const roundedKm = (km) => Math.max(KM_ROUNDING_STEP, Math.round(km / KM_ROUNDING_STEP) * KM_ROUNDING_STEP);

// A browser can say "es-ES": the language is what comes before the region.
export const dayDistanceSentence = (language, day, km) => {
    const sentence = DAY_DISTANCE_SENTENCES[language?.split('-')[0]] ?? englishDayDistanceSentence;
    return sentence(day, km);
};
