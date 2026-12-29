import { MAINTENANCE_SOON_DAYS, MAINTENANCE_SOON_KM, MAINTENANCE_STATUS } from './vehicleConstants.js';

const DAY_MS = 86_400_000;

const daysBetween = (fromDay, toDay) => Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS);

// How a reminder stands today: overdue, soon or ok, by its date or its km, whichever is nearer.
// Without a known odometer a reminder due at some km can't be told apart from ok, so it reads ok
// and `kmLeft` is null: the app then shows the km it is due at instead of how many are left.
// "Soon" by date starts as many days before as the person asked to be told.
export const maintenanceStatusOf = ({ dueOn, dueKm, notifyDaysBefore = MAINTENANCE_SOON_DAYS }, { today, currentKm }) => {
    const daysLeft = dueOn ? daysBetween(today, dueOn) : null;
    const kmLeft = dueKm != null && currentKm != null ? dueKm - currentKm : null;
    const reached = (daysLeft !== null && daysLeft <= 0) || (kmLeft !== null && kmLeft <= 0);
    const near = (daysLeft !== null && daysLeft <= notifyDaysBefore) || (kmLeft !== null && kmLeft <= MAINTENANCE_SOON_KM);
    const status = reached ? MAINTENANCE_STATUS.OVERDUE : near ? MAINTENANCE_STATUS.SOON : MAINTENANCE_STATUS.OK;
    return { status, daysLeft, kmLeft };
};

const STATUS_ORDER = [MAINTENANCE_STATUS.OVERDUE, MAINTENANCE_STATUS.SOON, MAINTENANCE_STATUS.OK];

const NO_DATE = '9999-12-31';

// Most urgent first: overdue, then soon, then the rest by date. Days and km don't compare, so
// those due only at some km follow, fewest km left first.
export const byUrgency = (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
    || (a.dueOn ?? NO_DATE).localeCompare(b.dueOn ?? NO_DATE)
    || (a.kmLeft ?? Infinity) - (b.kmLeft ?? Infinity);

// Months later on the same day of the month, or the last day when that month is shorter.
export const addMonths = (day, months) => {
    const [year, month, date] = day.split('-').map(Number);
    const target = new Date(Date.UTC(year, month - 1 + months, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(date, lastDay));
    return target.toISOString().slice(0, 10);
};
