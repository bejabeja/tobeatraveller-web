import { exploreTripCategories, VEHICLE_TYPES } from "@tobeatraveller/shared";

// What Explore keeps in the address, so the page comes back the same after opening a trip and
// going back, and a search can be shared. The place keeps the name it already had: the map
// and the home search link to /explore?location=...
const PARAM_BY_FILTER = {
  query: "location",
  category: "category",
  budgetMin: "budgetMin",
  budgetMax: "budgetMax",
  durationMin: "durationMin",
  durationMax: "durationMax",
  travelersCount: "travelers",
  vehicleType: "vehicle",
  withVehicle: "trips",
};
const SORT_PARAM = "sort";

export const DEFAULT_EXPLORE_SORT = "featured";
export const EXPLORE_SORTS = ["featured", "recent", "liked", "commented", "cheapest"];

export const WITH_VEHICLE_ON = "true";
// Explore opens on the trips slept in a van, a motorhome or a car, the ones the platform is about;
// the address only says so when someone chose to see every trip.
const ALL_TRIPS = "all";
export const DEFAULT_EXPLORE_FILTERS = { withVehicle: WITH_VEHICLE_ON };
const TRAVELERS_COUNTS = ["solo", "couple", "group", "large"];
const NUMBER_FILTERS = ["budgetMin", "budgetMax", "durationMin", "durationMax"];
const NUMBER_PATTERN = /^\d+(\.\d+)?$/;

const isValidFilter = (filter, value) => {
  if (filter === "category") return exploreTripCategories.some((category) => category.value === value);
  if (filter === "vehicleType") return VEHICLE_TYPES.includes(value);
  if (filter === "travelersCount") return TRAVELERS_COUNTS.includes(value);
  if (NUMBER_FILTERS.includes(filter)) return NUMBER_PATTERN.test(value);
  return true;
};

export const exploreStateFromSearchParams = (searchParams) => {
  const filters = searchParams.get(PARAM_BY_FILTER.withVehicle) === ALL_TRIPS ? {} : { ...DEFAULT_EXPLORE_FILTERS };
  Object.entries(PARAM_BY_FILTER).forEach(([filter, param]) => {
    if (filter === "withVehicle") return;
    const value = searchParams.get(param)?.trim();
    if (value && isValidFilter(filter, value)) filters[filter] = value;
  });
  const sort = searchParams.get(SORT_PARAM);
  return { filters, sortBy: EXPLORE_SORTS.includes(sort) ? sort : DEFAULT_EXPLORE_SORT };
};

// Whatever else the address carries (a campaign tag, say) stays as it was.
export const exploreSearchParamsFromState = ({ filters, sortBy }, currentSearchParams = new URLSearchParams()) => {
  const searchParams = new URLSearchParams(currentSearchParams);
  [...Object.values(PARAM_BY_FILTER), SORT_PARAM].forEach((param) => searchParams.delete(param));
  Object.entries(PARAM_BY_FILTER).forEach(([filter, param]) => {
    if (filter !== "withVehicle" && filters[filter]) searchParams.set(param, filters[filter]);
  });
  if (!filters.withVehicle) searchParams.set(PARAM_BY_FILTER.withVehicle, ALL_TRIPS);
  if (sortBy !== DEFAULT_EXPLORE_SORT) searchParams.set(SORT_PARAM, sortBy);
  return searchParams;
};

// A destination on the world map counts every trip there, so Explore shows them all, not only the ones by van.
export const exploreDestinationPath = (destinationName) =>
  `/explore?${exploreSearchParamsFromState({ filters: { query: destinationName }, sortBy: DEFAULT_EXPLORE_SORT })}`;
