import { describe, expect, it } from 'vitest';
import { addMonths, byUrgency, maintenanceStatusOf } from '../../utils/maintenanceStatus.js';

const TODAY = '2026-12-12';

describe('maintenanceStatusOf', () => {
    it('is overdue on its very day', () => {
        expect(maintenanceStatusOf({ dueOn: TODAY }, { today: TODAY, currentKm: null }))
            .toEqual({ status: 'overdue', daysLeft: 0, kmLeft: null });
    });

    it('comes near a month before its date', () => {
        expect(maintenanceStatusOf({ dueOn: '2027-01-11' }, { today: TODAY, currentKm: null }).status).toBe('soon');
        expect(maintenanceStatusOf({ dueOn: '2027-01-12' }, { today: TODAY, currentKm: null }).status).toBe('ok');
    });

    it('comes near as many days before as the person asked for', () => {
        const reminder = { dueOn: '2026-12-26', notifyDaysBefore: 7 };

        expect(maintenanceStatusOf(reminder, { today: TODAY, currentKm: null }).status).toBe('ok');
        expect(maintenanceStatusOf({ ...reminder, notifyDaysBefore: 14 }, { today: TODAY, currentKm: null }).status).toBe('soon');
    });

    it('comes near 1000 km before and is reached at its km', () => {
        expect(maintenanceStatusOf({ dueKm: 150000 }, { today: TODAY, currentKm: 148999 }).status).toBe('ok');
        expect(maintenanceStatusOf({ dueKm: 150000 }, { today: TODAY, currentKm: 149000 })).toEqual({ status: 'soon', daysLeft: null, kmLeft: 1000 });
        expect(maintenanceStatusOf({ dueKm: 150000 }, { today: TODAY, currentKm: 150200 }).status).toBe('overdue');
    });

    it('goes by whichever comes first, the date or the km', () => {
        const reminder = { dueOn: '2027-06-01', dueKm: 150000 };

        expect(maintenanceStatusOf(reminder, { today: TODAY, currentKm: 150100 }).status).toBe('overdue');
    });

    it('cannot tell how many km are left without an odometer, and does not call it due', () => {
        expect(maintenanceStatusOf({ dueKm: 150000 }, { today: TODAY, currentKm: null })).toEqual({ status: 'ok', daysLeft: null, kmLeft: null });
    });
});

describe('byUrgency', () => {
    it('puts those due only at some km by how many km are left', () => {
        const reminders = [
            { id: 'far', status: 'ok', dueOn: null, kmLeft: 9000 },
            { id: 'unknown', status: 'ok', dueOn: null, kmLeft: null },
            { id: 'near', status: 'ok', dueOn: null, kmLeft: 3000 },
        ];

        expect([...reminders].sort(byUrgency).map(({ id }) => id)).toEqual(['near', 'far', 'unknown']);
    });

    it('puts overdue first, then soon, then the rest by date', () => {
        const reminders = [
            { id: 'later', status: 'ok', dueOn: '2027-09-01' },
            { id: 'km-only', status: 'ok', dueOn: null },
            { id: 'sooner', status: 'ok', dueOn: '2027-03-01' },
            { id: 'soon', status: 'soon', dueOn: '2027-01-01' },
            { id: 'overdue', status: 'overdue', dueOn: '2026-11-01' },
        ];

        expect([...reminders].sort(byUrgency).map(({ id }) => id)).toEqual(['overdue', 'soon', 'sooner', 'later', 'km-only']);
    });
});

describe('addMonths', () => {
    it('keeps the day of the month, or the last one when the month is shorter', () => {
        expect(addMonths('2026-12-12', 12)).toBe('2027-12-12');
        expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    });
});
