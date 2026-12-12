import { formatCalendarDay, formatNumber } from './formatLocale.js';

// The years the API accepts for a van, so a typo is caught before it is sent.
export const VEHICLE_YEAR_RANGE = Object.freeze({ min: 1950, max: 2100 });
export const VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'lpg', 'electric', 'hybrid', 'other'];
export const MAINTENANCE_KINDS = ['oil', 'itv', 'insurance', 'tyres', 'service', 'timing_belt', 'gas', 'other'];
export const MAINTENANCE_STATUSES = Object.freeze({ OVERDUE: 'overdue', SOON: 'soon', OK: 'ok' });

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
