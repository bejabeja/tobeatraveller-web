import { toCalendarDay } from '../utils/date.js';

export class Vehicle {
    constructor({ name, vehicleType, make, model, year, fuelType, odometerKm, updatedAt }) {
        this.name = name;
        this.vehicleType = vehicleType ?? null;
        this.make = make;
        this.model = model;
        this.year = year;
        this.fuelType = fuelType;
        this.odometerKm = odometerKm;
        this.updatedAt = updatedAt;
    }

    static fromDb(row) {
        return new Vehicle({
            name: row.name,
            vehicleType: row.vehicle_type,
            make: row.make,
            model: row.model,
            year: row.year,
            fuelType: row.fuel_type,
            odometerKm: row.odometer_km,
            updatedAt: row.updated_at,
        });
    }

    toDTO() {
        return {
            name: this.name, vehicleType: this.vehicleType, make: this.make, model: this.model, year: this.year,
            fuelType: this.fuelType, odometerKm: this.odometerKm, updatedAt: this.updatedAt,
        };
    }
}

export class MaintenanceReminder {
    constructor({ id, userId, kind, label, dueOn, dueKm, intervalMonths, intervalKm, notifyDaysBefore, note, lastDoneOn, lastDoneKm, notifiedFor, currentKm }) {
        this.id = id;
        this.userId = userId;
        this.kind = kind;
        this.label = label;
        this.dueOn = dueOn;
        this.dueKm = dueKm;
        this.intervalMonths = intervalMonths;
        this.intervalKm = intervalKm;
        this.notifyDaysBefore = notifyDaysBefore;
        this.note = note;
        this.lastDoneOn = lastDoneOn;
        this.lastDoneKm = lastDoneKm;
        this.notifiedFor = notifiedFor;
        this.currentKm = currentKm;
    }

    static fromDb(row) {
        return new MaintenanceReminder({
            id: row.id,
            userId: row.user_id,
            kind: row.kind,
            label: row.label,
            dueOn: row.due_on ? toCalendarDay(row.due_on) : null,
            dueKm: row.due_km,
            intervalMonths: row.interval_months,
            intervalKm: row.interval_km,
            notifyDaysBefore: row.notify_days_before,
            note: row.note,
            lastDoneOn: row.last_done_on ? toCalendarDay(row.last_done_on) : null,
            lastDoneKm: row.last_done_km,
            notifiedFor: row.notified_for,
            currentKm: row.current_km == null ? null : Number(row.current_km),
        });
    }

    toDTO() {
        return {
            id: this.id, kind: this.kind, label: this.label,
            dueOn: this.dueOn, dueKm: this.dueKm, intervalMonths: this.intervalMonths, intervalKm: this.intervalKm,
            notifyDaysBefore: this.notifyDaysBefore, note: this.note,
            lastDoneOn: this.lastDoneOn, lastDoneKm: this.lastDoneKm,
        };
    }
}
