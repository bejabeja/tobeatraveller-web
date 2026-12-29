import { NotFoundError } from '../errors/NotFoundError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { addMonths, byUrgency, maintenanceStatusOf } from '../utils/maintenanceStatus.js';
import { MAX_MAINTENANCE_REMINDERS } from '../utils/vehicleConstants.js';

const REMINDER_NOT_FOUND_MESSAGE = 'Maintenance reminder not found';
const DAY_MS = 86_400_000;

export const todayCalendarDay = (now = new Date()) => now.toISOString().slice(0, 10);

// Time zones run from a day behind UTC to a day ahead of it.
const MAX_VIEWER_DAY_OFFSET_DAYS = 1;

// "Today" where the person is, so it doesn't turn a day early or late around midnight; a day
// further than any time zone can be is not believed, and UTC's is used.
export const viewerToday = (clientDay, now = new Date()) => {
    const serverDay = todayCalendarDay(now);
    if (!clientDay) return serverDay;
    const offsetDays = Math.abs(Date.parse(`${clientDay}T00:00:00Z`) - Date.parse(`${serverDay}T00:00:00Z`)) / DAY_MS;
    return offsetDays <= MAX_VIEWER_DAY_OFFSET_DAYS ? clientDay : serverDay;
};

const withStatus = (reminder, context) => ({ ...reminder.toDTO(), ...maintenanceStatusOf(reminder, context) });

export class VehicleService {
    constructor(vehicleRepository) {
        this.vehicleRepository = vehicleRepository;
    }

    // The profile (null until filled in), the odometer as best known, and every reminder with
    // how it stands today where the person is (`clientDay`), most urgent first.
    async getVehicle(userId, clientDay = null, now = new Date()) {
        const today = viewerToday(clientDay, now);
        const [vehicle, currentKm, reminders] = await Promise.all([
            this.vehicleRepository.findByUserId(userId),
            this.vehicleRepository.findCurrentKm(userId),
            this.vehicleRepository.findReminders(userId),
        ]);
        return {
            vehicle: vehicle ? vehicle.toDTO() : null,
            currentKm,
            reminders: reminders.map(reminder => withStatus(reminder, { today, currentKm })).sort(byUrgency),
        };
    }

    async saveProfile(userId, profile) {
        const vehicle = await this.vehicleRepository.saveProfile(userId, profile);
        return vehicle.toDTO();
    }

    async createReminder(userId, fields, today = todayCalendarDay()) {
        const count = await this.vehicleRepository.countReminders(userId);
        if (count >= MAX_MAINTENANCE_REMINDERS) throw new ValidationError('validation.maintenanceRemindersMax');
        const reminder = await this.vehicleRepository.createReminder(userId, fields);
        return this._withCurrentStatus(userId, reminder, today);
    }

    // The phone app does not send the notice or the note yet: left out, they stay as they were.
    async updateReminder(userId, reminderId, fields, today = todayCalendarDay()) {
        const existing = await this._findOwnReminder(userId, reminderId);
        const reminder = await this.vehicleRepository.updateReminder(userId, reminderId, {
            notifyDaysBefore: existing.notifyDaysBefore, note: existing.note,
            ...fields, lastDoneOn: existing.lastDoneOn, lastDoneKm: existing.lastDoneKm,
        });
        return this._withCurrentStatus(userId, reminder, today);
    }

    // Done today (or on `doneOn`) at the odometer as best known (or `doneKm`). With an interval
    // it comes back that much later; a one-off is done for good and goes away.
    async completeReminder(userId, reminderId, { doneOn, doneKm } = {}, today = todayCalendarDay()) {
        const reminder = await this._findOwnReminder(userId, reminderId);
        if (!reminder.intervalMonths && !reminder.intervalKm) {
            await this.vehicleRepository.deleteReminder(userId, reminderId);
            return { deleted: true };
        }
        const day = doneOn ?? today;
        const km = doneKm ?? await this.vehicleRepository.findCurrentKm(userId);
        if (reminder.intervalKm && km == null && !reminder.intervalMonths) {
            throw new ValidationError('validation.maintenanceDoneKmRequired');
        }
        const updated = await this.vehicleRepository.updateReminder(userId, reminderId, {
            kind: reminder.kind,
            label: reminder.label,
            dueOn: reminder.intervalMonths ? addMonths(day, reminder.intervalMonths) : null,
            dueKm: reminder.intervalKm && km != null ? km + reminder.intervalKm : null,
            intervalMonths: reminder.intervalMonths,
            intervalKm: reminder.intervalKm,
            notifyDaysBefore: reminder.notifyDaysBefore,
            note: reminder.note,
            lastDoneOn: day,
            lastDoneKm: km,
        });
        return this._withCurrentStatus(userId, updated, today);
    }

    async deleteReminder(userId, reminderId) {
        const deleted = await this.vehicleRepository.deleteReminder(userId, reminderId);
        if (!deleted) throw new NotFoundError(REMINDER_NOT_FOUND_MESSAGE);
    }

    async _findOwnReminder(userId, reminderId) {
        const reminder = await this.vehicleRepository.findReminder(userId, reminderId);
        if (!reminder) throw new NotFoundError(REMINDER_NOT_FOUND_MESSAGE);
        return reminder;
    }

    async _withCurrentStatus(userId, reminder, today) {
        const currentKm = await this.vehicleRepository.findCurrentKm(userId);
        return withStatus(reminder, { today, currentKm });
    }
}
