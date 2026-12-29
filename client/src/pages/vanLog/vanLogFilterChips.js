import { formatCalendarDay } from "@tobeatraveller/shared";
import { SHORT_DAY } from "./vanLogDates";

// Chips summarize the active filters next to the toggle so the "you're
// filtered" state stays visible without keeping every field expanded.
// Currency is included here (unlike hasActiveFilters above) since seeing a
// non-default currency is exactly the kind of state a chip should surface.
export const getFilterChips = ({
  filters, updateFilter, clearDates, tripOptions, myItineraries, categoryLabel, language, t,
}) => {
  const filterChips = [];
  if (filters.category) {
    filterChips.push({
      key: "category",
      label: categoryLabel(filters.category),
      onRemove: () => updateFilter("category", ""),
    });
  }
  if (filters.country) {
    filterChips.push({ key: "country", label: filters.country, onRemove: () => updateFilter("country", "") });
  }
  if (filters.itineraryId) {
    filterChips.push({
      key: "trip",
      label: tripOptions.find((trip) => trip.id === filters.itineraryId)?.title
        ?? (myItineraries ?? []).find((trip) => trip.id === filters.itineraryId)?.title
        ?? filters.itineraryId,
      onRemove: () => updateFilter("itineraryId", ""),
    });
  }
  if (filters.currency) {
    filterChips.push({ key: "currency", label: filters.currency, onRemove: () => updateFilter("currency", "") });
  }
  if (filters.dateFrom && filters.dateTo) {
    filterChips.push({
      key: "dateRange",
      label: t("vanLog.dateRangeChip", { from: formatCalendarDay(filters.dateFrom, language, SHORT_DAY), to: formatCalendarDay(filters.dateTo, language, SHORT_DAY) }),
      onRemove: clearDates,
    });
  } else if (filters.dateFrom) {
    filterChips.push({
      key: "dateFrom",
      label: t("vanLog.dateFromChip", { date: formatCalendarDay(filters.dateFrom, language, SHORT_DAY) }),
      onRemove: () => updateFilter("dateFrom", ""),
    });
  } else if (filters.dateTo) {
    filterChips.push({
      key: "dateTo",
      label: t("vanLog.dateToChip", { date: formatCalendarDay(filters.dateTo, language, SHORT_DAY) }),
      onRemove: () => updateFilter("dateTo", ""),
    });
  }

  return filterChips;
};
