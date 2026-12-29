import { describe, expect, it } from 'vitest';
import { completeMaintenanceSchema, createItineraryDataSchema, itineraryFiltersQuerySchema, maintenanceReminderSchema, vehicleProfileSchema } from '../../utils/schemasValidation.js';
import { buildPushMessage } from '../../utils/pushMessages.js';

describe('maintenanceReminderSchema', () => {
    it('takes a reminder due on a date, at some km, or both', () => {
        expect(maintenanceReminderSchema.safeParse({ kind: 'itv', dueOn: '2027-03-01', intervalMonths: 12 }).success).toBe(true);
        expect(maintenanceReminderSchema.safeParse({ kind: 'oil', dueKm: 150000, intervalKm: 15000 }).success).toBe(true);
    });

    it('takes how many days before to tell, and an empty note as none', () => {
        expect(maintenanceReminderSchema.safeParse({ kind: 'itv', dueOn: '2027-03-01', notifyDaysBefore: 14, note: '  ' }).data)
            .toMatchObject({ notifyDaysBefore: 14, note: null });
    });

    it('asks for a date or km to be due at', () => {
        expect(maintenanceReminderSchema.safeParse({ kind: 'oil', intervalKm: 15000 }).error.issues[0].message).toBe('validation.maintenanceDueRequired');
    });

    it.each([
        [{ kind: 'paint', dueOn: '2027-03-01' }],
        [{ kind: 'itv', dueOn: '2027-02-30' }],
        [{ kind: 'oil', dueKm: 1500.5 }],
        [{ kind: 'oil', dueKm: 150000, intervalKm: 10 }],
        [{ kind: 'itv', dueOn: '2027-03-01', notifyDaysBefore: 45 }],
        [{ kind: 'itv', dueOn: '2027-03-01', note: 'x'.repeat(501) }],
        [{ kind: 'oil', dueKm: 150000, plate: '1234ABC' }],
    ])('refuses %o', (reminder) => {
        expect(maintenanceReminderSchema.safeParse(reminder).success).toBe(false);
    });
});

describe('vehicleProfileSchema', () => {
    it('keeps an empty name as none, and refuses fields it does not keep', () => {
        expect(vehicleProfileSchema.safeParse({ name: '  ', make: 'Fiat' }).data).toEqual({ name: null, make: 'Fiat' });
        expect(vehicleProfileSchema.safeParse({ plate: '1234ABC' }).success).toBe(false);
    });
});

describe('completeMaintenanceSchema', () => {
    it('takes nothing at all, for done today at the km known', () => {
        expect(completeMaintenanceSchema.safeParse({}).success).toBe(true);
    });
});

describe('the maintenance push', () => {
    it('says how many things on the van are due, in the person\'s language', () => {
        expect(buildPushMessage('maintenance_due', 'es', { remainingCount: 2 })).toEqual({
            title: 'Mantenimiento de la furgo',
            body: 'Tienes 2 mantenimientos de la furgo próximos o vencidos.',
        });
    });
});

describe('vehicle type and optional category', () => {
    const trip = {
        title: 'Fiordos', location: { name: 'Bergen', lat: 60.39, lon: 5.32 },
        startDate: '2027-06-01', endDate: '2027-06-14', numberOfPeople: 2, budget: 900, currency: 'EUR',
    };

    it('takes a trip without a category', () => {
        expect(createItineraryDataSchema.safeParse(trip).success).toBe(true);
    });

    it('takes the kind of van a trip is done in, and refuses one it does not know', () => {
        expect(createItineraryDataSchema.safeParse({ ...trip, vehicleType: 'motorhome' }).success).toBe(true);
        expect(createItineraryDataSchema.safeParse({ ...trip, vehicleType: 'yacht' }).success).toBe(false);
        expect(createItineraryDataSchema.safeParse({ ...trip, vehicleType: 'car' }).success).toBe(true);
    });

    it('takes the kind of van on the profile', () => {
        expect(vehicleProfileSchema.safeParse({ vehicleType: 'converted_van' }).success).toBe(true);
    });

    it('ignores a kind of van it does not know in the Explore filters', () => {
        expect(itineraryFiltersQuerySchema.parse({ vehicleType: 'yacht' }).vehicleType).toBeUndefined();
        expect(itineraryFiltersQuerySchema.parse({ vehicleType: 'camper_van' }).vehicleType).toBe('camper_van');
    });
});
