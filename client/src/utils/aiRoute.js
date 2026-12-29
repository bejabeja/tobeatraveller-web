import { keptPlacesForAI, userFacingError, withKeptPlaces } from "@tobeatraveller/shared";
import { GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary } from "../services/itineraries";
import { trackEvent } from "./analytics";
import { ANALYTICS_EVENTS, TRIP_KINDS } from "./analyticsEvents";

export const UNPICKED_PLACE_CATEGORY = "other";

// What the person can change in a stop, to tell whether they have.
const editableParts = ({ infoPlace, category, description }) => ({
  name: infoPlace?.name ?? "", category: category ?? UNPICKED_PLACE_CATEGORY, description: description ?? "",
});

const isAsTheAIMadeIt = (place) => {
  if (!place.madeByAI) return false;
  const current = editableParts(place);
  return Object.keys(current).every((part) => current[part] === place.madeByAI[part]);
};

const withAIVersion = (place) => ({ ...place, madeByAI: editableParts(place) });

const toFormPlace = (place) => withAIVersion({
  description: place.description,
  category: place.category ?? UNPICKED_PLACE_CATEGORY,
  dayNumber: place.dayNumber ?? 1,
  infoPlace: {
    name: place.title,
    label: place.label ?? place.title,
    coordinates: {
      lat: parseFloat(place.latitude ?? place.lat ?? 0),
      lon: parseFloat(place.longitude ?? place.lng ?? 0),
    },
  },
});

// What the person put or changed themselves, which asking the AI for a route must not take away.
export const ownPlaces = (places) => places.filter((place) => !isAsTheAIMadeIt(place) && place.infoPlace?.name?.trim());

// A route by the AI as the form of a trip keeps it: its places, and the days they fall on.
export const planRouteWithAI = async ({
  destination, days, category, numberOfTravellers, budget, currency, pace, language, intention, keptPlaces = [],
}) => {
  const data = await generateSmartItinerary({
    destination: destination.name, destinationCoordinates: destination.coordinates, days,
    category, numberOfTravellers, budget, currency, pace, language,
    intention: intention?.trim() || undefined,
    keepPlaces: keptPlaces.length > 0 ? keptPlacesForAI(keptPlaces) : undefined,
  });
  trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.ITINERARY, pace, days });
  const places = withKeptPlaces(keptPlaces, data.places.map(toFormPlace));
  return {
    places,
    days: [...new Set(places.map((place) => place.dayNumber ?? 1))].sort((a, b) => a - b),
    estimatedBudget: data.estimatedBudget,
  };
};

export const aiRouteErrorMessage = (t, error) => (
  error.message === GENERATE_TIMEOUT_MESSAGE
    ? t("itineraryForm.generateTimeout")
    : userFacingError(t, error, t("itineraryForm.errorGenerate"))
);
