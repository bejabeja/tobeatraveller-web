const EARTH_RADIUS_KM = 6371;
// The same reckoning as the API's (dayDrivingDistance.js): roads wind, and a drive is about a
// third longer than the straight line between its stops.
const ROAD_DISTANCE_FACTOR = 1.3;
const KM_ROUNDING_STEP = 5;
const PLACES_IN_A_DRIVE = 2;
const PLACE_TO_SLEEP_CATEGORY = 'camping';
// The sentence that gives a day's km in one of its stops, as the API and the official routes write
// it: "Día 1: unos 90 km desde Sevilla."
const MEASURED_KM = /(?:Día|Jour|Giorno|Tag|Day) (\d+)\s?: [^.]*?(?:unos|environ|circa|etwa|about) (\d+) km\b/;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

// A stop typed by hand, not chosen from the list, is saved at 0,0: nowhere, as the maps take it.
const coordinatesOf = ({ latitude, longitude }) => {
    if (latitude == null || longitude == null || latitude === '' || longitude === '') return null;
    const coordinates = { latitude: Number(latitude), longitude: Number(longitude) };
    const isNowhere = coordinates.latitude === 0 && coordinates.longitude === 0;
    return Number.isFinite(coordinates.latitude) && Number.isFinite(coordinates.longitude) && !isNowhere ? coordinates : null;
};

const straightLineKm = (from, to) => {
    const latitudeDelta = toRadians(to.latitude - from.latitude);
    const longitudeDelta = toRadians(to.longitude - from.longitude);
    const a = Math.sin(latitudeDelta / 2) ** 2
        + Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};

const estimatedKm = (path) => {
    const points = path.map(coordinatesOf);
    if (points.length < PLACES_IN_A_DRIVE || points.includes(null)) return null;
    const km = ROAD_DISTANCE_FACTOR * points.slice(1).reduce((total, point, index) => total + straightLineKm(points[index], point), 0);
    return Math.max(KM_ROUNDING_STEP, Math.round(km / KM_ROUNDING_STEP) * KM_ROUNDING_STEP);
};

const measuredKm = (day, stops) => {
    for (const { place } of stops) {
        const match = MEASURED_KM.exec(place.description ?? '');
        if (match && Number(match[1]) === day) return Number(match[2]);
    }
    return null;
};

// The days of a trip as they are travelled: the visits of each, where it sleeps (its last place,
// when that is a campsite) and its km, from where the day before ended. `km` is null for a day
// with a stop without coordinates, or with no drive, rather than a guess. `index` is each
// place's position in the whole trip, which the map goes by.
export const tripDays = (places = []) => {
    const stopsByDay = new Map();
    places.forEach((place, index) => {
        const day = place.dayNumber ?? 1;
        if (!stopsByDay.has(day)) stopsByDay.set(day, []);
        stopsByDay.get(day).push({ place, index });
    });

    let previousStop = null;
    return [...stopsByDay.keys()].sort((a, b) => a - b).map((day) => {
        const stops = stopsByDay.get(day);
        const lastStop = stops.at(-1);
        const night = lastStop.place.category === PLACE_TO_SLEEP_CATEGORY ? lastStop : null;
        const path = [previousStop, ...stops].filter(Boolean).map(({ place }) => place);
        previousStop = lastStop;
        return { day, stops, night, km: measuredKm(day, stops) ?? estimatedKm(path) };
    });
};

// Null when any day after the first is unknown: a total that leaves a drive out would mislead.
export const tripTotalKm = (days) => {
    const [firstDay, ...laterDays] = days;
    if (!firstDay || laterDays.some(({ km }) => km === null)) return null;
    if (firstDay.km === null && firstDay.stops.length >= PLACES_IN_A_DRIVE) return null;
    const total = days.reduce((sum, { km }) => sum + (km ?? 0), 0);
    return total || null;
};
