import { v4 as uuidv4 } from 'uuid';
import client from '../db/clientPostgres.js';
import { MaintenanceReminder, Vehicle } from '../models/vehicle.js';
import { MAINTENANCE_SOON_DAYS } from '../utils/vehicleConstants.js';

// The odometer as best known: the higher of the one typed in the profile and the last fill-up.
const CURRENT_KM_SQL = (userColumn) => `GREATEST(
    (SELECT odometer_km FROM vehicles WHERE user_id = ${userColumn}),
    (SELECT MAX(odometer_km) FROM van_log_entries WHERE user_id = ${userColumn})
)`;

const REMINDER_COLUMNS = 'id, user_id, kind, label, due_on, due_km, interval_months, interval_km, notify_days_before, note, last_done_on, last_done_km, notified_for';

export class VehicleRepository {
    async findByUserId(userId) {
        const result = await client.query('SELECT * FROM vehicles WHERE user_id = $1', [userId]);
        return result.rows[0] ? Vehicle.fromDb(result.rows[0]) : null;
    }

    async saveProfile(userId, { name, vehicleType, make, model, year, fuelType, odometerKm }) {
        const result = await client.query(
            `INSERT INTO vehicles (user_id, name, make, model, year, fuel_type, odometer_km, vehicle_type, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
             ON CONFLICT (user_id) DO UPDATE SET
                 name = EXCLUDED.name, make = EXCLUDED.make, model = EXCLUDED.model, year = EXCLUDED.year,
                 fuel_type = EXCLUDED.fuel_type, odometer_km = EXCLUDED.odometer_km,
                 vehicle_type = EXCLUDED.vehicle_type,
                 updated_at = NOW()
             RETURNING *`,
            [userId, name ?? null, make ?? null, model ?? null, year ?? null, fuelType ?? null, odometerKm ?? null, vehicleType ?? null]
        );
        return Vehicle.fromDb(result.rows[0]);
    }

    async findCurrentKm(userId) {
        const result = await client.query(`SELECT ${CURRENT_KM_SQL('$1')} AS current_km`, [userId]);
        const km = result.rows[0]?.current_km;
        return km == null ? null : Number(km);
    }

    async findReminders(userId) {
        const result = await client.query(
            `SELECT ${REMINDER_COLUMNS} FROM vehicle_maintenance_reminders WHERE user_id = $1 ORDER BY created_at`,
            [userId]
        );
        return result.rows.map(row => MaintenanceReminder.fromDb(row));
    }

    async countReminders(userId) {
        const result = await client.query('SELECT COUNT(*) AS count FROM vehicle_maintenance_reminders WHERE user_id = $1', [userId]);
        return Number(result.rows[0].count);
    }

    async findReminder(userId, reminderId) {
        const result = await client.query(
            `SELECT ${REMINDER_COLUMNS} FROM vehicle_maintenance_reminders WHERE id = $1 AND user_id = $2`,
            [reminderId, userId]
        );
        return result.rows[0] ? MaintenanceReminder.fromDb(result.rows[0]) : null;
    }

    async createReminder(userId, { kind, label, dueOn, dueKm, intervalMonths, intervalKm, notifyDaysBefore, note }) {
        const result = await client.query(
            `INSERT INTO vehicle_maintenance_reminders (id, user_id, kind, label, due_on, due_km, interval_months, interval_km, notify_days_before, note)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING ${REMINDER_COLUMNS}`,
            [
                uuidv4(), userId, kind, label ?? null, dueOn ?? null, dueKm ?? null, intervalMonths ?? null, intervalKm ?? null,
                notifyDaysBefore ?? MAINTENANCE_SOON_DAYS, note ?? null,
            ]
        );
        return MaintenanceReminder.fromDb(result.rows[0]);
    }

    // A changed due, or how long before to tell, is a new one to be told about, so what was told is
    // forgotten. Anything else (a note, say) would only repeat the same notice.
    async updateReminder(userId, reminderId, { kind, label, dueOn, dueKm, intervalMonths, intervalKm, notifyDaysBefore, note, lastDoneOn, lastDoneKm }) {
        const result = await client.query(
            `UPDATE vehicle_maintenance_reminders
             SET kind = $3, label = $4, due_on = $5, due_km = $6, interval_months = $7, interval_km = $8,
                 last_done_on = $9, last_done_km = $10, notify_days_before = $11, note = $12,
                 notified_for = CASE
                     WHEN due_on IS DISTINCT FROM $5 OR due_km IS DISTINCT FROM $6 OR notify_days_before IS DISTINCT FROM $11 THEN NULL
                     ELSE notified_for
                 END
             WHERE id = $1 AND user_id = $2
             RETURNING ${REMINDER_COLUMNS}`,
            [
                reminderId, userId, kind, label ?? null, dueOn ?? null, dueKm ?? null, intervalMonths ?? null, intervalKm ?? null,
                lastDoneOn ?? null, lastDoneKm ?? null, notifyDaysBefore ?? MAINTENANCE_SOON_DAYS, note ?? null,
            ]
        );
        return result.rows[0] ? MaintenanceReminder.fromDb(result.rows[0]) : null;
    }

    async deleteReminder(userId, reminderId) {
        const result = await client.query('DELETE FROM vehicle_maintenance_reminders WHERE id = $1 AND user_id = $2', [reminderId, userId]);
        return result.rowCount > 0;
    }

    // Every reminder that could be due by `lastDay` by its date, or at some km: with the owner's
    // odometer, for the daily job to work out which ones to tell about.
    async findRemindersToCheck(lastDay) {
        const result = await client.query(
            `SELECT ${REMINDER_COLUMNS}, ${CURRENT_KM_SQL('r.user_id')} AS current_km
             FROM vehicle_maintenance_reminders r
             WHERE r.due_on <= $1 OR r.due_km IS NOT NULL`,
            [lastDay]
        );
        return result.rows.map(row => MaintenanceReminder.fromDb(row));
    }

    // `told`: [{ id, notifiedFor }], each reminder with the due and stage it was told about.
    async markNotified(told) {
        if (told.length === 0) return;
        await client.query(
            `UPDATE vehicle_maintenance_reminders r SET notified_for = t.notified_for
             FROM UNNEST($1::UUID[], $2::VARCHAR[]) AS t(id, notified_for)
             WHERE r.id = t.id`,
            [told.map(({ id }) => id), told.map(({ notifiedFor }) => notifiedFor)]
        );
    }
}
