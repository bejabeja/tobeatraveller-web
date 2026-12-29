// The slides of the web recap and the figures of its card. The phone app keeps its own, in shared.
export const STORY_SLIDES = Object.freeze({
  COVER: "cover",
  DAYS: "days",
  COUNTRIES: "countries",
  KILOMETERS: "kilometers",
  MOMENT: "moment",
  SPENDING: "spending",
  STAMPS: "stamps",
  SHARE: "share",
  EMPTY: "empty",
});

// One per part of the year with something in it, between the cover and the card to share.
// `stamps` is the summary of their passport, or null when it could not be loaded.
export const storySlides = (recap, stamps) => {
  if (!recap?.hasActivity) return [STORY_SLIDES.EMPTY];
  return [
    STORY_SLIDES.COVER,
    recap.daysOnRoad > 0 && STORY_SLIDES.DAYS,
    recap.countries.codes.length > 0 && STORY_SLIDES.COUNTRIES,
    recap.vanLog.kilometers > 0 && STORY_SLIDES.KILOMETERS,
    recap.bestMoment && STORY_SLIDES.MOMENT,
    recap.spending.length > 0 && STORY_SLIDES.SPENDING,
    stamps?.earnedCount > 0 && STORY_SLIDES.STAMPS,
    STORY_SLIDES.SHARE,
  ].filter(Boolean);
};

const MAX_CARD_FIGURES = 4;
// In the order they are shown, with each one's label in the locales.
const CARD_FIGURES = [
  { labelKey: "recap.statDays", valueOf: (summary) => summary.daysOnRoad },
  { labelKey: "recap.statCountries", valueOf: (summary) => summary.countryCount },
  { labelKey: "recap.statTrips", valueOf: (summary) => summary.trips },
  { labelKey: "recap.statMemories", valueOf: (summary) => summary.memories },
  { labelKey: "recap.statNights", valueOf: (summary) => summary.nights },
  { labelKey: "recap.statRefuels", valueOf: (summary) => summary.refuels },
  { labelKey: "recap.statStamps", valueOf: (summary) => summary.stamps },
];

// Only those above zero: a year with no memories still fills the card with what it does have.
export const cardFigures = (summary) => CARD_FIGURES
  .map(({ labelKey, valueOf }) => ({ labelKey, value: valueOf(summary) }))
  .filter(({ value }) => value > 0)
  .slice(0, MAX_CARD_FIGURES);

// A private trip's title goes out only when its owner chooses so.
export const cardLongestTrip = (recap, { includePrivate }) => (includePrivate ? recap.trips.longest : recap.trips.longestPublic);

export const hasPrivateToShare = (recap) => recap.countries.privateCodes.length > 0 || recap.trips.count > recap.trips.publicCount;
