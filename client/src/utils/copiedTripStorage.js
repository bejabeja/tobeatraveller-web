import { ITINERARY_DRAFT_KEY_PREFIX, ownCoverPhotoUrl } from "@tobeatraveller/shared";
import { clearItineraryDraft, readItineraryDraft, saveItineraryDraft } from "./itineraryDraftStorage";

// Someone else's route copied without an account: a draft like the others, one for each route
// instead of one for each person, so copying a second one never replaces the first.
const COPY_OWNER_PREFIX = "copy:";
const COPY_KEY_PREFIX = `${ITINERARY_DRAFT_KEY_PREFIX}${COPY_OWNER_PREFIX}`;
const ownerOf = (tripId) => `${COPY_OWNER_PREFIX}${tripId}`;

export const copiedTripPath = (tripId) => `/itinerary/${tripId}/draft`;

export const readCopiedTrip = (tripId) => readItineraryDraft(ownerOf(tripId));
export const saveCopiedTrip = (tripId, draft) => saveItineraryDraft(ownerOf(tripId), draft);
export const clearCopiedTrip = (tripId) => clearItineraryDraft(ownerOf(tripId));

// The one changed last. Reading them all also takes off the device the ones that are too old.
export const latestCopiedTrip = () => {
  let keys = [];
  try {
    keys = Object.keys(localStorage).filter((key) => key.startsWith(COPY_KEY_PREFIX));
  } catch {
    // Storage the browser does not let the page use keeps no draft.
  }
  return keys
    .map((key) => key.slice(COPY_KEY_PREFIX.length))
    .map((tripId) => ({ tripId, draft: readCopiedTrip(tripId) }))
    .filter(({ draft }) => draft)
    .sort((one, other) => other.draft.savedAt - one.draft.savedAt)[0] ?? null;
};

const asNumber = (value) => Number(value) || 0;

export const draftOfTrip = (itinerary, authorName) => {
  const places = itinerary.places ?? [];
  const lastDay = Math.max(1, itinerary.tripTotalDays ?? 1, ...places.map((place) => place.dayNumber ?? 1));
  return {
    days: Array.from({ length: lastDay }, (_, index) => index + 1),
    values: {
      title: itinerary.title,
      startDate: "",
      budget: itinerary.budget ? String(Number(itinerary.budget)) : "",
      currency: itinerary.currency ?? "",
      places: places.map((place) => ({
        description: place.description ?? "",
        category: place.category ?? undefined,
        dayNumber: place.dayNumber ?? 1,
        infoPlace: {
          name: place.name,
          label: place.label ?? place.name,
          coordinates: { lat: asNumber(place.latitude), lon: asNumber(place.longitude) },
        },
      })),
      destination: {
        name: itinerary.location?.name ?? "",
        label: itinerary.location?.label ?? "",
        coordinates: { lat: asNumber(itinerary.location?.lat), lon: asNumber(itinerary.location?.lon) },
      },
      // What the copy keeps of the route, not changed here.
      copied: {
        authorName,
        coverUrl: ownCoverPhotoUrl(itinerary),
        description: itinerary.description,
        startDate: itinerary.startDate?.slice(0, 10) ?? null,
        numberOfPeople: itinerary.numberOfPeople,
        category: itinerary.category,
        vehicleType: itinerary.vehicleType,
        source: itinerary.source,
      },
    },
  };
};
