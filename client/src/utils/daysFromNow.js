const DAYS_IN_WEEK = 7;
const DAYS_IN_MONTH = 30;
const DAYS_IN_YEAR = 365;

// "tomorrow", "in 2 weeks", "3 days ago": the nearest whole unit, in the app's language.
export const formatDaysFromNow = (days, language) => {
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  const distance = Math.abs(days);
  if (distance >= DAYS_IN_YEAR) return format.format(Math.round(days / DAYS_IN_YEAR), "year");
  if (distance >= 2 * DAYS_IN_MONTH) return format.format(Math.round(days / DAYS_IN_MONTH), "month");
  if (distance >= 2 * DAYS_IN_WEEK) return format.format(Math.round(days / DAYS_IN_WEEK), "week");
  return format.format(days, "day");
};
