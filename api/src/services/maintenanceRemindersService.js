import { logger } from '../utils/logger.js';
import { maintenanceStatusOf } from '../utils/maintenanceStatus.js';
import { MAINTENANCE_SOON_DAYS, MAINTENANCE_STATUS } from '../utils/vehicleConstants.js';
import { todayCalendarDay } from './vehicleService.js';

const DAY_MS = 86_400_000;
const MAINTENANCE_NOTIFICATION_TYPE = 'maintenance_due';
// Owners are told a few at a time, not to exhaust the database connection pool.
const REMINDER_BATCH_SIZE = 20;

// Each due is told once when it comes near and once more when it is reached.
const notifiedKeyOf = ({ dueOn, dueKm }, status) => `${status}:${dueOn ?? ''}:${dueKm ?? ''}`;

// Every day, whoever has maintenance coming near or past is told how many, in the app and by push.
export class MaintenanceRemindersService {
    constructor(vehicleRepository, notificationsService) {
        this.vehicleRepository = vehicleRepository;
        this.notificationsService = notificationsService;
    }

    async sendMaintenanceReminders(now = new Date()) {
        const today = todayCalendarDay(now);
        const lastDay = todayCalendarDay(new Date(now.getTime() + MAINTENANCE_SOON_DAYS * DAY_MS));
        const reminders = await this.vehicleRepository.findRemindersToCheck(lastDay);

        const toTellByUser = new Map();
        for (const reminder of reminders) {
            const { status } = maintenanceStatusOf(reminder, { today, currentKm: reminder.currentKm });
            if (status === MAINTENANCE_STATUS.OK) continue;
            const notifiedFor = notifiedKeyOf(reminder, status);
            if (reminder.notifiedFor === notifiedFor) continue;
            toTellByUser.set(reminder.userId, [...(toTellByUser.get(reminder.userId) ?? []), { id: reminder.id, notifiedFor }]);
        }

        const owners = [...toTellByUser.entries()];
        for (let start = 0; start < owners.length; start += REMINDER_BATCH_SIZE) {
            await Promise.all(owners.slice(start, start + REMINDER_BATCH_SIZE).map(async ([userId, told]) => {
                try {
                    await this.notificationsService.createNotification({
                        userId, actorId: userId, type: MAINTENANCE_NOTIFICATION_TYPE, remainingCount: told.length,
                    });
                    await this.vehicleRepository.markNotified(told);
                } catch (err) {
                    logger.error(`[vehicle] failed to remind ${userId} of maintenance:`, err);
                }
            }));
        }
        logger.info(`[vehicle] reminded ${owners.length} owners of maintenance`);
        return { reminded: owners.length };
    }
}
