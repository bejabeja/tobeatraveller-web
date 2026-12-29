// The only list of allowed kinds the API checks; the database takes any. Keep in sync with
// shared/src/utils/vehicle.js#VEHICLE_TYPES, and give a new kind its name in vehicle.types in every locale.
export const VEHICLE_TYPES = ['camper_van', 'converted_van', 'motorhome', 'car'];
export const VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'lpg', 'electric', 'hybrid', 'other'];
export const MAINTENANCE_KINDS = ['oil', 'itv', 'insurance', 'tyres', 'service', 'timing_belt', 'gas', 'other'];

export const MAINTENANCE_STATUS = Object.freeze({ OVERDUE: 'overdue', SOON: 'soon', OK: 'ok' });

// Far enough ahead to book a garage or an ITV slot, close enough not to nag for months.
export const MAINTENANCE_SOON_DAYS = 30;
// How many days ahead a person can ask to be told, never more than the above: the daily job looks no
// further. Keep in sync with shared/src/utils/vehicle.js#MAINTENANCE_NOTICE_DAYS.
export const MAINTENANCE_NOTICE_DAYS = [7, 14, MAINTENANCE_SOON_DAYS];
export const MAINTENANCE_SOON_KM = 1000;

// Far above a real van's list (oil, filters, ITV, insurance, tyres, belt, gas...).
export const MAX_MAINTENANCE_REMINDERS = 30;
