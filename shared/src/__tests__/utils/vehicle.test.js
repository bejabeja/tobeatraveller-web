import { describe, expect, it } from 'vitest';
import { countMaintenanceDue, kmProblem, describeMaintenanceDue, describeMaintenanceRepeat, maintenanceTitle, vehicleProfileWithType } from '../../utils/vehicle.js';

const t = (key, vars) => (vars ? `${key}(${Object.entries(vars).map(([k, v]) => `${k}=${v}`).join(',')})` : key);

describe('describeMaintenanceDue', () => {
    it('says when, by date and by km, with how much is left', () => {
        const text = describeMaintenanceDue({ dueOn: '2027-03-01', daysLeft: 79, dueKm: 150000, kmLeft: 500 }, t, 'en');

        expect(text).toBe('vehicle.dueDateIn(date=Mar 1, 2027,count=79)vehicle.dueOrvehicle.dueKmLeft(km=150,000,left=500)');
    });

    it('says by how much it is past', () => {
        expect(describeMaintenanceDue({ dueOn: '2026-12-01', daysLeft: -11 }, t, 'en')).toBe('vehicle.dueDateAgo(date=Dec 1, 2026,count=11)');
        expect(describeMaintenanceDue({ dueKm: 150000, kmLeft: -200 }, t, 'en')).toBe('vehicle.dueKmOver(km=150,000,over=200)');
    });

    it('gives only the km it is due at when the odometer is not known', () => {
        expect(describeMaintenanceDue({ dueKm: 150000, kmLeft: null }, t, 'en')).toBe('vehicle.dueKmAt(km=150,000)');
    });
});

describe('describeMaintenanceRepeat', () => {
    it('says how often it comes back, or nothing for a one-off', () => {
        expect(describeMaintenanceRepeat({ intervalMonths: 12, intervalKm: 15000 }, t, 'en')).toBe('vehicle.everyMonths(count=12)vehicle.dueOrvehicle.everyKm(km=15,000)');
        expect(describeMaintenanceRepeat({ intervalMonths: null, intervalKm: null }, t, 'en')).toBeNull();
    });
});

describe('maintenanceTitle', () => {
    it('uses the name the person gave, or the kind', () => {
        expect(maintenanceTitle({ kind: 'oil', label: 'Aceite y filtros' }, t)).toBe('Aceite y filtros');
        expect(maintenanceTitle({ kind: 'itv', label: null }, t)).toBe('vehicle.kind.itv');
    });
});

describe('countMaintenanceDue', () => {
    it('counts what is near or past', () => {
        expect(countMaintenanceDue([{ status: 'overdue' }, { status: 'soon' }, { status: 'ok' }])).toBe(2);
    });
});

describe('vehicleProfileWithType', () => {
    // The API saves every field it is sent: leaving the rest out would clear the van's details.
    it('keeps the rest of the van as it was and changes only the kind', () => {
        const vehicle = { name: 'La Furgo', make: 'Fiat', model: 'Ducato', year: 2019, fuelType: 'diesel', odometerKm: 120000, vehicleType: null, updatedAt: '2026-12-01' };

        expect(vehicleProfileWithType(vehicle, 'motorhome')).toEqual({
            name: 'La Furgo', make: 'Fiat', model: 'Ducato', year: 2019, fuelType: 'diesel', odometerKm: 120000, vehicleType: 'motorhome',
        });
    });

    it('starts a profile with only the kind when there is no van yet', () => {
        expect(vehicleProfileWithType(null, 'car')).toEqual({
            name: null, make: null, model: null, year: null, fuelType: null, odometerKm: null, vehicleType: 'car',
        });
    });
});

// Regression: -500 km said only "This value is not valid", without saying what was expected.
describe('kmProblem', () => {
    it('says km cannot be negative', () => {
        expect(kmProblem(-500)).toBe('validation.odometerNotNegative');
    });

    it('says km are written without decimals', () => {
        expect(kmProblem(Number.NaN)).toBe('validation.odometerWholeKm');
    });

    it('finds nothing wrong with whole km, or none written', () => {
        expect(kmProblem(149000)).toBeNull();
        expect(kmProblem(null)).toBeNull();
    });
});
