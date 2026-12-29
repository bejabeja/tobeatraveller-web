import { NO_TRIP_CATEGORY } from "@tobeatraveller/shared";

// What the form has, as the API takes a new trip.
export const newTripBody = (data, userId) => ({
  userId,
  title: data.title,
  description: data.description,
  location: {
    name: data.destination.name,
    label: data.destination.label,
    lat: data.destination.coordinates.lat,
    lon: data.destination.coordinates.lon,
  },
  startDate: data.startDate,
  endDate: data.endDate,
  budget: data.budget,
  currency: data.currency,
  numberOfPeople: Number(data.numberOfTravellers),
  places: data.places.map((place, index) => ({
    description: place.description,
    category: place.category || "other",
    orderIndex: index,
    dayNumber: place.dayNumber ?? 1,
    infoPlace: {
      name: place.infoPlace.name,
      label: place.infoPlace.label ?? place.infoPlace.name,
      lat: place.infoPlace.coordinates?.lat ?? 0,
      lon: place.infoPlace.coordinates?.lon ?? 0,
    },
  })),
  category: data.category || NO_TRIP_CATEGORY,
  isPublic: data.isPublic,
  vehicleType: data.vehicleType ?? null,
});
