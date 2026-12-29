import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MaintenanceRemindersService } from '../../services/maintenanceRemindersService.js';

const NOW = new Date('2026-12-12T08:15:00Z');
const reminder = (fields) => ({ id: 'r1', userId: 'u1', dueOn: null, dueKm: null, notifiedFor: null, currentKm: null, ...fields });

describe('MaintenanceRemindersService.sendMaintenanceReminders', () => {
    let vehicleRepository;
    let notificationsService;

    beforeEach(() => {
        vehicleRepository = { findRemindersToCheck: vi.fn(), markNotified: vi.fn(async () => {}) };
        notificationsService = { createNotification: vi.fn(async () => true) };
    });

    it('tells each owner once how many of theirs are near or past, and remembers it', async () => {
        vehicleRepository.findRemindersToCheck.mockResolvedValue([
            reminder({ id: 'itv', dueOn: '2026-12-20' }),
            reminder({ id: 'oil', dueKm: 150000, currentKm: 150100 }),
            reminder({ id: 'far', dueOn: '2027-06-01' }),
            reminder({ id: 'other-owner', userId: 'u2', dueOn: '2026-12-01' }),
        ]);

        const result = await new MaintenanceRemindersService(vehicleRepository, notificationsService).sendMaintenanceReminders(NOW);

        expect(result).toEqual({ reminded: 2 });
        expect(notificationsService.createNotification).toHaveBeenCalledWith({ userId: 'u1', actorId: 'u1', type: 'maintenance_due', remainingCount: 2 });
        expect(notificationsService.createNotification).toHaveBeenCalledWith({ userId: 'u2', actorId: 'u2', type: 'maintenance_due', remainingCount: 1 });
        expect(vehicleRepository.markNotified).toHaveBeenCalledWith([
            { id: 'itv', notifiedFor: 'soon:2026-12-20:' },
            { id: 'oil', notifiedFor: 'overdue::150000' },
        ]);
    });

    it('waits until as many days before as the owner asked for', async () => {
        vehicleRepository.findRemindersToCheck.mockResolvedValue([reminder({ dueOn: '2026-12-26', notifyDaysBefore: 7 })]);

        const result = await new MaintenanceRemindersService(vehicleRepository, notificationsService).sendMaintenanceReminders(NOW);

        expect(result).toEqual({ reminded: 0 });
    });

    it('does not tell again about the same due at the same stage, but does once it is reached', async () => {
        vehicleRepository.findRemindersToCheck.mockResolvedValue([
            reminder({ id: 'told', dueOn: '2026-12-20', notifiedFor: 'soon:2026-12-20:' }),
            reminder({ id: 'now-due', userId: 'u2', dueOn: '2026-12-12', notifiedFor: 'soon:2026-12-12:' }),
        ]);

        await new MaintenanceRemindersService(vehicleRepository, notificationsService).sendMaintenanceReminders(NOW);

        expect(notificationsService.createNotification).toHaveBeenCalledTimes(1);
        expect(notificationsService.createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u2' }));
    });

    it('keeps going for the others when telling one owner fails, and tries that one again tomorrow', async () => {
        vehicleRepository.findRemindersToCheck.mockResolvedValue([
            reminder({ id: 'a', userId: 'u1', dueOn: '2026-12-01' }),
            reminder({ id: 'b', userId: 'u2', dueOn: '2026-12-01' }),
        ]);
        notificationsService.createNotification.mockImplementation(async ({ userId }) => {
            if (userId === 'u1') throw new Error('push down');
            return true;
        });

        await new MaintenanceRemindersService(vehicleRepository, notificationsService).sendMaintenanceReminders(NOW);

        expect(vehicleRepository.markNotified).toHaveBeenCalledTimes(1);
        expect(vehicleRepository.markNotified).toHaveBeenCalledWith([{ id: 'b', notifiedFor: 'overdue:2026-12-01:' }]);
    });
});
