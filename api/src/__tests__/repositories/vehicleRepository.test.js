import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { VehicleRepository } from '../../repositories/vehicleRepository.js';

describe('VehicleRepository', () => {
    const repo = new VehicleRepository();

    beforeEach(() => db.query.mockReset());

    it('saves the kind of van and reads it back', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ user_id: 'u1', vehicle_type: 'motorhome' }] });

        const vehicle = await repo.saveProfile('u1', { name: 'La Furgo', vehicleType: 'motorhome' });

        const [query, params] = db.query.mock.calls[0];
        expect(query).toMatch(/vehicle_type = EXCLUDED.vehicle_type/);
        expect(params[7]).toBe('motorhome');
        expect(vehicle.vehicleType).toBe('motorhome');
    });

    // Regression: adding a note to a reminder already told about sent the same notice again.
    it('forgets what was told only when the due, or how long before to tell, changes', async () => {
        db.query.mockResolvedValueOnce({ rows: [] });

        await repo.updateReminder('u1', 'r1', { kind: 'itv', dueOn: '2027-03-01', note: 'Taller' });

        const [query] = db.query.mock.calls[0];
        expect(query).toMatch(/due_on IS DISTINCT FROM \$5 OR due_km IS DISTINCT FROM \$6 OR notify_days_before IS DISTINCT FROM \$11 THEN NULL\s+ELSE notified_for/);
    });

    it('only touches the reminders of the person asking', async () => {
        db.query.mockResolvedValueOnce({ rowCount: 0 });

        const deleted = await repo.deleteReminder('u1', 'r1');

        expect(db.query.mock.calls[0][1]).toEqual(['r1', 'u1']);
        expect(deleted).toBe(false);
    });

    it('reads the dates as calendar days and the odometer as a number', async () => {
        db.query.mockResolvedValueOnce({ rows: [{
            id: 'r1', user_id: 'u1', kind: 'itv', label: null, due_on: new Date(2027, 2, 1), due_km: null,
            interval_months: 12, interval_km: null, last_done_on: null, last_done_km: null, notified_for: null, current_km: '149500',
        }] });

        const [reminder] = await repo.findRemindersToCheck('2027-01-11');

        expect(reminder.dueOn).toBe('2027-03-01');
        expect(reminder.currentKm).toBe(149500);
    });

    it('remembers what each reminder was told about, in one statement', async () => {
        db.query.mockResolvedValueOnce({});

        await repo.markNotified([{ id: 'a', notifiedFor: 'soon:2026-12-20:' }, { id: 'b', notifiedFor: 'overdue::150000' }]);

        expect(db.query).toHaveBeenCalledTimes(1);
        expect(db.query.mock.calls[0][1]).toEqual([['a', 'b'], ['soon:2026-12-20:', 'overdue::150000']]);
    });

    it('does not reach the database when there is nothing to remember', async () => {
        await repo.markNotified([]);

        expect(db.query).not.toHaveBeenCalled();
    });
});
