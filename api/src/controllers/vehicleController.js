import { NotFoundError } from '../errors/NotFoundError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { completeMaintenanceSchema, maintenanceReminderIdSchema, maintenanceReminderSchema, vehicleProfileSchema, viewerDaySchema } from '../utils/schemasValidation.js';

const firstErrorOf = (result) => new ValidationError(result.error.errors[0]?.message || 'Validation failed');
// An id that is not even a UUID names no reminder; the database would reject it with a 500.
const unknownReminder = (req) => !maintenanceReminderIdSchema.safeParse(req.params.id).success;
const REMINDER_NOT_FOUND = () => new NotFoundError('Maintenance reminder not found');

export class VehicleController {
    constructor(vehicleService, maintenanceRemindersService) {
        this.vehicleService = vehicleService;
        this.maintenanceRemindersService = maintenanceRemindersService;
    }

    async getVehicle(req, res, next) {
        const result = viewerDaySchema.safeParse(req.query.today);
        if (!result.success) return next(firstErrorOf(result));
        try {
            res.status(200).json(await this.vehicleService.getVehicle(req.user.id, result.data));
        } catch (error) {
            next(error);
        }
    }

    async saveProfile(req, res, next) {
        const result = vehicleProfileSchema.safeParse(req.body);
        if (!result.success) return next(firstErrorOf(result));
        try {
            res.status(200).json(await this.vehicleService.saveProfile(req.user.id, result.data));
        } catch (error) {
            next(error);
        }
    }

    async createReminder(req, res, next) {
        const result = maintenanceReminderSchema.safeParse(req.body);
        if (!result.success) return next(firstErrorOf(result));
        try {
            res.status(201).json(await this.vehicleService.createReminder(req.user.id, result.data));
        } catch (error) {
            next(error);
        }
    }

    async updateReminder(req, res, next) {
        if (unknownReminder(req)) return next(REMINDER_NOT_FOUND());
        const result = maintenanceReminderSchema.safeParse(req.body);
        if (!result.success) return next(firstErrorOf(result));
        try {
            res.status(200).json(await this.vehicleService.updateReminder(req.user.id, req.params.id, result.data));
        } catch (error) {
            next(error);
        }
    }

    async completeReminder(req, res, next) {
        if (unknownReminder(req)) return next(REMINDER_NOT_FOUND());
        const result = completeMaintenanceSchema.safeParse(req.body ?? {});
        if (!result.success) return next(firstErrorOf(result));
        try {
            res.status(200).json(await this.vehicleService.completeReminder(req.user.id, req.params.id, result.data));
        } catch (error) {
            next(error);
        }
    }

    async deleteReminder(req, res, next) {
        if (unknownReminder(req)) return next(REMINDER_NOT_FOUND());
        try {
            await this.vehicleService.deleteReminder(req.user.id, req.params.id);
            res.status(204).end();
        } catch (error) {
            next(error);
        }
    }

    async sendRemindersScheduled(req, res, next) {
        try {
            res.status(200).json(await this.maintenanceRemindersService.sendMaintenanceReminders());
        } catch (error) {
            next(error);
        }
    }
}
