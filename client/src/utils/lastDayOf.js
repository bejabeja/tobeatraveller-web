const MILLISECONDS_PER_DAY = 86400000;

// Both days as "2027-03-26". Reckoned in UTC, where every day lasts the same: by the clock of
// the place, a trip across the change to summer time ended a day early.
export const lastDayOf = (startDate, days) => new Date(Date.parse(startDate) + (days - 1) * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
