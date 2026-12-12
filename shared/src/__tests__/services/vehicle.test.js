import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { completeMaintenanceReminder, getVehicle } from '../../services/vehicle.js';

// Regression: the API took "today" as UTC's, so just after midnight in Spain a reminder read a
// day off and "done" was dated the day before.
describe('vehicle services', () => {
    beforeEach(() => {
        setApiUrl('http://api.test');
        setTokenStorage({ getItem: async () => 'test-token', setItem: async () => {}, removeItem: async () => {} });
        global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 13, 0, 30));
    });

    afterEach(() => vi.useRealTimers());

    it("asks for the van on the person's own day", async () => {
        await getVehicle();

        expect(global.fetch.mock.calls[0][0]).toBe('http://api.test/vehicle?today=2026-12-13');
    });

    it("dates a reminder done on the person's own day", async () => {
        await completeMaintenanceReminder('r1');

        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ doneOn: '2026-12-13' });
    });

    it('keeps the day and km given', async () => {
        await completeMaintenanceReminder('r1', { doneOn: '2026-12-01', doneKm: 120000 });

        expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ doneOn: '2026-12-01', doneKm: 120000 });
    });
});
