import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ValidationError } from '../../errors/ValidationError.js';
import { VehicleService, viewerToday } from '../../services/vehicleService.js';

const TODAY = '2026-12-12';
const reminderFrom = (fields) => ({
    id: 'r1', kind: 'oil', label: null, dueOn: null, dueKm: null, intervalMonths: null, intervalKm: null, lastDoneOn: null, lastDoneKm: null,
    ...fields,
    toDTO() { const { toDTO, ...dto } = this; return dto; },
});
const repositoryWith = (overrides = {}) => ({
    findByUserId: vi.fn(async () => null),
    findCurrentKm: vi.fn(async () => null),
    findReminders: vi.fn(async () => []),
    countReminders: vi.fn(async () => 0),
    findReminder: vi.fn(async () => null),
    createReminder: vi.fn(async (userId, fields) => reminderFrom(fields)),
    updateReminder: vi.fn(async (userId, id, fields) => reminderFrom({ id, ...fields })),
    deleteReminder: vi.fn(async () => true),
    ...overrides,
});

describe('VehicleService.getVehicle', () => {
    it('shows each reminder with how it stands today, the most urgent first', async () => {
        const repository = repositoryWith({
            findCurrentKm: async () => 149500,
            findReminders: async () => [
                reminderFrom({ id: 'itv', kind: 'itv', dueOn: '2027-08-01' }),
                reminderFrom({ id: 'oil', kind: 'oil', dueKm: 150000 }),
            ],
        });

        const { reminders, currentKm, vehicle } = await new VehicleService(repository).getVehicle('u1', TODAY, new Date(`${TODAY}T12:00:00Z`));

        expect(vehicle).toBeNull();
        expect(currentKm).toBe(149500);
        expect(reminders.map(({ id, status, kmLeft }) => [id, status, kmLeft])).toEqual([['oil', 'soon', 500], ['itv', 'ok', null]]);
    });
});

describe('VehicleService.createReminder', () => {
    it('refuses one more past the limit', async () => {
        const repository = repositoryWith({ countReminders: async () => 30 });

        await expect(new VehicleService(repository).createReminder('u1', { kind: 'oil', dueKm: 1 }, TODAY)).rejects.toThrow(ValidationError);
        expect(repository.createReminder).not.toHaveBeenCalled();
    });
});

describe('VehicleService.completeReminder', () => {
    it('keeps the notice and the note for the next time', async () => {
        const repository = repositoryWith({
            findReminder: async () => reminderFrom({ kind: 'itv', dueOn: '2026-12-20', intervalMonths: 12, notifyDaysBefore: 7, note: 'Taller' }),
        });

        await new VehicleService(repository).completeReminder('u1', 'r1', {}, TODAY);

        expect(repository.updateReminder).toHaveBeenCalledWith('u1', 'r1', expect.objectContaining({ notifyDaysBefore: 7, note: 'Taller' }));
    });

    it('brings a repeating one back an interval after it was done, at the odometer as best known', async () => {
        const repository = repositoryWith({
            findReminder: async () => reminderFrom({ kind: 'oil', dueKm: 150000, dueOn: '2026-12-01', intervalKm: 15000, intervalMonths: 12 }),
            findCurrentKm: async () => 150300,
        });

        await new VehicleService(repository).completeReminder('u1', 'r1', {}, TODAY);

        expect(repository.updateReminder).toHaveBeenCalledWith('u1', 'r1', expect.objectContaining({
            dueOn: '2027-12-12', dueKm: 165300, lastDoneOn: TODAY, lastDoneKm: 150300,
        }));
    });

    it('takes the day and km it was really done, when given', async () => {
        const repository = repositoryWith({
            findReminder: async () => reminderFrom({ kind: 'oil', dueKm: 150000, intervalKm: 15000 }),
        });

        await new VehicleService(repository).completeReminder('u1', 'r1', { doneOn: '2026-12-01', doneKm: 149800 }, TODAY);

        expect(repository.updateReminder).toHaveBeenCalledWith('u1', 'r1', expect.objectContaining({ dueKm: 164800, lastDoneOn: '2026-12-01' }));
    });

    it('lets a one-off go once it is done', async () => {
        const repository = repositoryWith({ findReminder: async () => reminderFrom({ kind: 'other', dueOn: '2026-12-20' }) });

        const result = await new VehicleService(repository).completeReminder('u1', 'r1', {}, TODAY);

        expect(result).toEqual({ deleted: true });
        expect(repository.deleteReminder).toHaveBeenCalledWith('u1', 'r1');
    });

    it('asks for the km when only they say when it comes back and none are known', async () => {
        const repository = repositoryWith({ findReminder: async () => reminderFrom({ kind: 'oil', dueKm: 150000, intervalKm: 15000 }) });

        await expect(new VehicleService(repository).completeReminder('u1', 'r1', {}, TODAY)).rejects.toThrow('validation.maintenanceDoneKmRequired');
    });

    it('says a reminder that is not theirs does not exist', async () => {
        await expect(new VehicleService(repositoryWith()).completeReminder('u1', 'someone-elses', {}, TODAY)).rejects.toThrow(NotFoundError);
    });
});

describe('VehicleService.updateReminder', () => {
    // The phone app does not send them yet: editing there must not wipe what was chosen on the web.
    it('keeps the notice and the note when they are left out, and changes them when sent', async () => {
        const repository = repositoryWith({ findReminder: async () => reminderFrom({ notifyDaysBefore: 7, note: 'Taller' }) });
        const service = new VehicleService(repository);

        await service.updateReminder('u1', 'r1', { kind: 'oil', dueKm: 160000 }, TODAY);
        await service.updateReminder('u1', 'r1', { kind: 'oil', dueKm: 160000, notifyDaysBefore: 14, note: null }, TODAY);

        expect(repository.updateReminder).toHaveBeenNthCalledWith(1, 'u1', 'r1', expect.objectContaining({ notifyDaysBefore: 7, note: 'Taller' }));
        expect(repository.updateReminder).toHaveBeenNthCalledWith(2, 'u1', 'r1', expect.objectContaining({ notifyDaysBefore: 14, note: null }));
    });

    it('keeps when it was last done', async () => {
        const repository = repositoryWith({ findReminder: async () => reminderFrom({ lastDoneOn: '2026-01-10', lastDoneKm: 120000 }) });

        await new VehicleService(repository).updateReminder('u1', 'r1', { kind: 'oil', dueKm: 160000 }, TODAY);

        expect(repository.updateReminder).toHaveBeenCalledWith('u1', 'r1', expect.objectContaining({ dueKm: 160000, lastDoneOn: '2026-01-10', lastDoneKm: 120000 }));
    });
});

// Regression: "today" was UTC's, so just after midnight in Spain a reminder read a day off.
describe('viewerToday', () => {
    const LATE_EVENING_UTC = new Date('2026-12-12T23:30:00Z');

    it("takes the person's own day, already tomorrow where they are", () => {
        expect(viewerToday('2026-12-13', LATE_EVENING_UTC)).toBe('2026-12-13');
    });

    it("keeps UTC's day when the person sends none", () => {
        expect(viewerToday(undefined, LATE_EVENING_UTC)).toBe('2026-12-12');
    });

    it('does not believe a day further away than any time zone', () => {
        expect(viewerToday('2026-12-20', LATE_EVENING_UTC)).toBe('2026-12-12');
    });
});
