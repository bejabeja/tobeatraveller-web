import { formatCalendarDay, formatNumber } from './formatLocale.js';

// The years the API accepts for a van, so a typo is caught before it is sent.
export const VEHICLE_YEAR_RANGE = Object.freeze({ min: 1950, max: 2100 });
// What is wrong with km read from a field (NaN when not a whole number), as a message that says
// what is expected; null when fine.
export const kmProblem = (km) => {
    if (Number.isNaN(km)) return 'validation.odometerWholeKm';
    if (km < 0) return 'validation.odometerNotNegative';
    return null;
};
// Keep in sync with api/src/utils/vehicleConstants.js#VEHICLE_TYPES.
export const VEHICLE_TYPES = ['camper_van', 'converted_van', 'motorhome', 'car'];
export const VEHICLE_TYPE_EMOJI = { camper_van: '🚐', converted_van: '🛠️', motorhome: '🚌', car: '🚗' };
// The platform is for vans: a new trip starts as done in one unless the profile says another kind.
export const DEFAULT_TRIP_VEHICLE_TYPE = 'camper_van';

// What saving the profile sends with only the kind changed: the API saves every field it is sent,
// so the rest of the van (name, make, km...) goes along as it was instead of being cleared.
export const vehicleProfileWithType = (vehicle, vehicleType) => ({
    name: vehicle?.name ?? null,
    make: vehicle?.make ?? null,
    model: vehicle?.model ?? null,
    year: vehicle?.year ?? null,
    fuelType: vehicle?.fuelType ?? null,
    odometerKm: vehicle?.odometerKm ?? null,
    vehicleType,
});

export const VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'lpg', 'electric', 'hybrid', 'other'];
export const MAINTENANCE_KINDS = ['oil', 'itv', 'insurance', 'tyres', 'service', 'timing_belt', 'gas', 'other'];
export const MAINTENANCE_STATUSES = Object.freeze({ OVERDUE: 'overdue', SOON: 'soon', OK: 'ok' });

// How many days ahead a person can ask to be told. Keep in sync with
// api/src/utils/vehicleConstants.js#MAINTENANCE_NOTICE_DAYS.
export const MAINTENANCE_NOTICE_DAYS = [7, 14, 30];
export const DEFAULT_MAINTENANCE_NOTICE_DAYS = 14;

export const MAINTENANCE_KIND_EMOJI = {
    oil: '🛢️', itv: '📋', insurance: '🛡️', tyres: '🛞', service: '🔧', timing_belt: '⚙️', gas: '🔥', other: '📝',
};

// What most vans need and how often, to start from instead of a blank form: the person changes
// what their manual says otherwise.
export const MAINTENANCE_DEFAULT_INTERVALS = {
    oil: { intervalMonths: 12, intervalKm: 15000 },
    itv: { intervalMonths: 12, intervalKm: null },
    insurance: { intervalMonths: 12, intervalKm: null },
    tyres: { intervalMonths: null, intervalKm: 40000 },
    service: { intervalMonths: 12, intervalKm: 20000 },
    timing_belt: { intervalMonths: 60, intervalKm: 120000 },
    gas: { intervalMonths: 24, intervalKm: null },
    other: { intervalMonths: null, intervalKm: null },
};

// Its own name when the person gave one, else the kind's.
export const maintenanceTitle = (reminder, t) => reminder.label || t(`vehicle.kind.${reminder.kind}`);

const kmText = (km, language) => formatNumber(km, language);

// When it is due, by date and by km ("12 Mar 2027, in 90 days · or at 150,000 km, 500 to go").
export const describeMaintenanceDue = (reminder, t, language) => {
    const parts = [];
    if (reminder.dueOn) {
        const date = formatCalendarDay(reminder.dueOn, language, { day: 'numeric', month: 'short', year: 'numeric' });
        const days = reminder.daysLeft;
        parts.push(days == null ? date
            : days > 0 ? t('vehicle.dueDateIn', { date, count: days })
                : days === 0 ? t('vehicle.dueDateToday', { date })
                    : t('vehicle.dueDateAgo', { date, count: -days }));
    }
    if (reminder.dueKm != null) {
        const km = kmText(reminder.dueKm, language);
        const left = reminder.kmLeft;
        parts.push(left == null ? t('vehicle.dueKmAt', { km })
            : left > 0 ? t('vehicle.dueKmLeft', { km, left: kmText(left, language) })
                : t('vehicle.dueKmOver', { km, over: kmText(-left, language) }));
    }
    return parts.join(t('vehicle.dueOr'));
};

// How often it comes back, or null for a one-off.
export const describeMaintenanceRepeat = (reminder, t, language) => {
    const parts = [];
    if (reminder.intervalMonths) parts.push(t('vehicle.everyMonths', { count: reminder.intervalMonths }));
    if (reminder.intervalKm) parts.push(t('vehicle.everyKm', { km: kmText(reminder.intervalKm, language) }));
    return parts.length > 0 ? parts.join(t('vehicle.dueOr')) : null;
};

export const countMaintenanceDue = (reminders = []) =>
    reminders.filter((reminder) => reminder.status !== MAINTENANCE_STATUSES.OK).length;
