const EARTH_RADIUS_KM = 6371;
// Roads wind: a drive is about a third longer than the straight line between its stops.
const ROAD_DISTANCE_FACTOR = 1.3;
const KM_ROUNDING_STEP = 5;
const PLACES_IN_A_DRIVE = 2;
// The category of the last place of a day on a route by van: where the van sleeps.
export const PLACE_TO_SLEEP_CATEGORY = 'camping';

const DAY_DISTANCE_SENTENCES = {
    es: (day, km) => `Día ${day}: unos ${km} km.`,
    ca: (day, km) => `Dia ${day}: uns ${km} km.`,
    fr: (day, km) => `Jour ${day} : environ ${km} km.`,
    it: (day, km) => `Giorno ${day}: circa ${km} km.`,
    de: (day, km) => `Tag ${day}: etwa ${km} km.`,
};
const englishDayDistanceSentence = (day, km) => `Day ${day}: about ${km} km.`;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const hasCoordinates = (place) => Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude);

export const straightLineKm = (from, to) => {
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

// The model lists a day's spare after its place to sleep, or two campsites in a day: each day has
// its visits first and one place to sleep at the end, which is what the rest of the route relies on.
export const withOneNightAtTheEndOfEachDay = (places) => {
    const days = [...new Set(places.map((place) => place.dayNumber))].sort((first, second) => first - second);
    return days.flatMap((day) => {
        const stops = places.filter((place) => place.dayNumber === day);
        const night = stops.findLast((place) => place.category === PLACE_TO_SLEEP_CATEGORY);
        const visits = stops.filter((place) => place.category !== PLACE_TO_SLEEP_CATEGORY);
        return night ? [...visits, night] : visits;
    });
};

const nearestTo = (from, candidates) => candidates.reduce((nearest, candidate) => (
    straightLineKm(from, candidate) < straightLineKm(from, nearest) ? candidate : nearest
));

// The model lists a day's visits in any order, and a day goes east and back west to sleep: each
// day after the first goes from where the van slept to the nearest visit, then to the nearest
// next, and ends where it sleeps. A day with a place without coordinates is left as it came.
export const withDaysInVisitingOrder = (places) => {
    const ordered = [];
    let lastNight = null;
    for (const day of new Set(places.map((place) => place.dayNumber))) {
        const stops = places.filter((place) => place.dayNumber === day);
        const night = stops.at(-1)?.category === PLACE_TO_SLEEP_CATEGORY ? stops.at(-1) : null;
        const visits = night ? stops.slice(0, -1) : stops;

        if (lastNight && hasCoordinates(lastNight) && visits.every(hasCoordinates)) {
            let from = lastNight;
            const left = [...visits];
            while (left.length) {
                const next = nearestTo(from, left);
                ordered.push(next);
                left.splice(left.indexOf(next), 1);
                from = next;
            }
        } else {
            ordered.push(...visits);
        }
        if (night) ordered.push(night);
        lastNight = stops.at(-1);
    }
    return ordered;
};

const routeKm = (stops) => stops.slice(1).reduce((total, stop, index) => total + straightLineKm(stops[index], stop), 0);

const centreOf = (stops) => ({
    latitude: stops.reduce((total, stop) => total + stop.latitude, 0) / stops.length,
    longitude: stops.reduce((total, stop) => total + stop.longitude, 0) / stops.length,
});

const farthestFrom = (from, candidates) => candidates.reduce((farthest, candidate) => (
    straightLineKm(from, candidate) > straightLineKm(from, farthest) ? candidate : farthest
));

// Going each time to the nearest visit leaves a far one for the end: Somiedo came after Llanes, and
// that day was 405 km. From the same start, a stretch is turned round, or a visit moved to another
// moment, for as long as that makes the route shorter.
const WORTH_CHANGING_KM = 0.001;
const withoutGoingBack = (route) => {
    let shortest = route;
    let isShorter = true;
    while (isShorter) {
        isShorter = false;
        for (let first = 1; first < shortest.length; first += 1) {
            for (let last = 1; last < shortest.length; last += 1) {
                if (first === last) continue;
                const moved = shortest.toSpliced(first, 1).toSpliced(last, 0, shortest[first]);
                const turned = [...shortest.slice(0, first), ...shortest.slice(first, last + 1).reverse(), ...shortest.slice(Math.max(first, last + 1))];
                const candidates = last > first ? [moved, turned] : [moved];
                const better = candidates.find((candidate) => routeKm(candidate) < routeKm(shortest) - WORTH_CHANGING_KM);
                if (!better) continue;
                shortest = better;
                isShorter = true;
            }
        }
    }
    return shortest;
};

// One line through every visit: it starts at the end of the route nearest to where the trip
// starts (or at either end), then goes each time to the nearest visit left, and is made shorter.
const oneWayRoute = (visits, startNear) => {
    const oneEnd = farthestFrom(centreOf(visits), visits);
    const otherEnd = farthestFrom(oneEnd, visits);
    let from = startNear && straightLineKm(startNear, otherEnd) < straightLineKm(startNear, oneEnd) ? otherEnd : oneEnd;
    const route = [from];
    const left = visits.filter((visit) => visit !== from);
    while (left.length) {
        from = nearestTo(from, left);
        route.push(from);
        left.splice(left.indexOf(from), 1);
    }
    return withoutGoingBack(route);
};

// The model spreads the visits over the days in any order: a 4-day route by the coast near
// Cartagena went to Águilas on day 2 and back to La Manga on day 3. The visits are put in one
// line, and each day keeps as many as it had, in that order. Each day sleeps at the model's night
// nearest to its new last visit: where no real campsite is found, that night stays, and the one
// the model put for another day could be at the other end of the route. When that line is no
// shorter than the model's order, or a visit has no coordinates, the route is left as it came.
export const withVisitsAlongOneRoute = (places, startNear = null) => {
    const days = [...new Set(places.map((place) => place.dayNumber))];
    const nightOfDay = new Map();
    const visitsPerDay = [];
    const visits = [];
    for (const day of days) {
        const stops = places.filter((place) => place.dayNumber === day);
        const night = stops.at(-1)?.category === PLACE_TO_SLEEP_CATEGORY ? stops.at(-1) : null;
        const dayVisits = night ? stops.slice(0, -1) : stops;
        nightOfDay.set(day, night);
        visitsPerDay.push(dayVisits.length);
        visits.push(...dayVisits);
    }
    if (visits.length < PLACES_IN_A_DRIVE || !visits.every(hasCoordinates)) return places;

    const route = oneWayRoute(visits, startNear);
    if (routeKm(route) >= routeKm(visits)) return places;

    const nightsLeft = [...nightOfDay.values()].filter((night) => night && hasCoordinates(night));
    const reordered = [];
    let next = 0;
    days.forEach((day, index) => {
        const dayVisits = route.slice(next, next + visitsPerDay[index]).map((visit) => ({ ...visit, dayNumber: day }));
        next += visitsPerDay[index];
        reordered.push(...dayVisits);
        const ownNight = nightOfDay.get(day);
        if (!ownNight) return;
        const lastVisit = dayVisits.at(-1);
        if (!lastVisit || !hasCoordinates(ownNight) || nightsLeft.length === 0) {
            reordered.push(ownNight);
            return;
        }
        const night = nearestTo(lastVisit, nightsLeft);
        nightsLeft.splice(nightsLeft.indexOf(night), 1);
        reordered.push({ ...night, dayNumber: day });
    });
    return reordered;
};

// About 200 km by road, the most the AI is told for a day: measured on 17 routes, a road is some
// 1.4 times this estimate.
const LONG_DAY_KM = 145;
const FAR_DETOUR_KM = 50;

// A day too long because of a visit far out of the way loses that visit: in a van, one place less
// is better than hours of driving. Not when it is all the day has, nor one that `mustKeep` says.
// The nights do not count, as each is swapped for a campsite next to the last visit of its day.
export const withoutFarDetours = (places, mustKeep = () => false) => {
    let kept = places;
    for (const day of new Set(places.map((place) => place.dayNumber))) {
        for (;;) {
            const visits = kept.filter((place) => place.category !== PLACE_TO_SLEEP_CATEGORY);
            const visitsOfDay = visits.filter((place) => place.dayNumber === day);
            const before = visits[visits.indexOf(visitsOfDay[0]) - 1];
            const after = visits[visits.indexOf(visitsOfDay.at(-1)) + 1];
            const kmOf = (stops) => estimatedRoadKm([before, ...stops].filter(Boolean));
            if (visitsOfDay.length < PLACES_IN_A_DRIVE || !visits.every(hasCoordinates) || kmOf(visitsOfDay) <= LONG_DAY_KM) break;

            const kmSavedWithout = (visit) => {
                const others = visitsOfDay.filter((other) => other !== visit);
                const throughTheNext = (stops) => kmOf([...stops, after].filter(Boolean));
                return throughTheNext(visitsOfDay) - throughTheNext(others);
            };
            const [farthest] = visitsOfDay.filter((visit) => !mustKeep(visit)).sort((first, second) => kmSavedWithout(second) - kmSavedWithout(first));
            if (!farthest || kmSavedWithout(farthest) < FAR_DETOUR_KM) break;
            kept = kept.filter((place) => place !== farthest);
        }
    }
    return kept;
};
