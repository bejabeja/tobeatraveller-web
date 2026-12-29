// What Explore narrows by besides the place and the country. The API has the same names in
// api/src/utils/routeFilters.js.
export const SEASONS = ["spring", "summer", "autumn", "winter"];
export const IDEAL_FOR = ["beaches", "nature", "towns", "heritage"];

// `inRow`: the ones asked for most, one tap away outside the panel too.
export const DURATIONS = [
  { labelKey: "explore.weekend", durationMin: "", durationMax: "3" },
  { labelKey: "explore.upToFiveDays", durationMin: "", durationMax: "5", inRow: true },
  { labelKey: "explore.weekOrMore", durationMin: "7", durationMax: "", inRow: true },
];
export const SEASON_IN_ROW = "winter";

export const isDuration = (duration, { durationMin = "", durationMax = "" }) =>
  duration.durationMin === durationMin && duration.durationMax === durationMax;
