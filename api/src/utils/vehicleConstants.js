export const VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'lpg', 'electric', 'hybrid', 'other'];
export const MAINTENANCE_KINDS = ['oil', 'itv', 'insurance', 'tyres', 'service', 'timing_belt', 'gas', 'other'];

export const MAINTENANCE_STATUS = Object.freeze({ OVERDUE: 'overdue', SOON: 'soon', OK: 'ok' });

// Far enough ahead to book a garage or an ITV slot, close enough not to nag for months.
export const MAINTENANCE_SOON_DAYS = 30;
export const MAINTENANCE_SOON_KM = 1000;

// Far above a real van's list (oil, filters, ITV, insurance, tyres, belt, gas...).
export const MAX_MAINTENANCE_REMINDERS = 30;
