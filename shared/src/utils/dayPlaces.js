// From this many places, a trip whose places arrive in one go (opening it to
// edit, or generating it) starts with its days folded, so the form isn't one
// very long page.
export const FOLD_DAYS_FROM_PLACES = 6;
const DAY_PREVIEW_PLACES = 3;

// What a folded day shows: its first place names and how many more it has.
export const dayPlacesPreview = (placeNames) => {
    const names = placeNames.map((name) => name?.trim()).filter(Boolean).slice(0, DAY_PREVIEW_PLACES);
    return { names, moreCount: placeNames.length - names.length };
};

// Every day but the first, so there is still something open to start from.
export const daysToFold = (days, placeCount) => (
    days.length > 1 && placeCount >= FOLD_DAYS_FROM_PLACES ? days.slice(1) : []
);

const FIRST_DAY = 1;
const nameKey = (name) => (name ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dayOf = (place) => place.dayNumber ?? FIRST_DAY;

// The places already in the plan, as the AI is told to keep them.
export const keptPlacesForAI = (places) => places
    .filter((place) => place.infoPlace?.name?.trim())
    .map((place) => ({ name: place.infoPlace.name.trim(), dayNumber: dayOf(place) }));

// The person's places stay as they were, first on their day; the AI's ones fill the rest of each
// day, ending with where to sleep. A place the AI made again anyway is left out.
export const withKeptPlaces = (keptPlaces, generatedPlaces) => {
    const keptNames = new Set(keptPlaces.map((place) => nameKey(place.infoPlace?.name)));
    const newPlaces = generatedPlaces.filter((place) => !keptNames.has(nameKey(place.infoPlace?.name)));
    const days = [...new Set([...keptPlaces, ...newPlaces].map(dayOf))].sort((a, b) => a - b);
    return days.flatMap((day) => [
        ...keptPlaces.filter((place) => dayOf(place) === day),
        ...newPlaces.filter((place) => dayOf(place) === day),
    ]);
};
