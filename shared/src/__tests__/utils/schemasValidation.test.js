import { describe, expect, it } from 'vitest';
import { createItinerarySchema, TRIP_DESCRIPTION_MAX_LENGTH, TRIP_TITLE_MAX_LENGTH, supplyItemSchema, updateUserSchema, vanLogEntrySchema } from '../../utils/schemasValidation.js';

// Regression coverage for the "can't save profile without a location" bug: the
// signup flow never asks for a location, but this schema required at least 2
// characters, so anyone with a blank location couldn't save any other profile
// change (e.g. just editing their bio) until they filled it in.
describe('updateUserSchema', () => {
    const baseFields = { username: 'traveller', name: null, about: null, bio: null };

    it('accepts an empty location', () => {
        const result = updateUserSchema.safeParse({ ...baseFields, location: '' });
        expect(result.success).toBe(true);
    });

    // The empty-string fix above didn't cover this: a user whose location was
    // never set has it stored (and returned by the API) as null, not ''.
    it('accepts a null location', () => {
        const result = updateUserSchema.safeParse({ ...baseFields, location: null });
        expect(result.success).toBe(true);
    });

    it('still rejects a location over 50 characters', () => {
        const result = updateUserSchema.safeParse({ ...baseFields, location: 'a'.repeat(51) });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.tooLong');
    });
});

// Regression coverage for the "€0 budget" bug: an itinerary saved without a
// budget used to be stored (and displayed) as 0, indistinguishable from a
// trip that genuinely costs nothing.
describe('createItinerarySchema budget', () => {
    const baseItinerary = {
        title: 'A weekend in Rome',
        destination: { name: 'Rome', label: 'Rome, Italy', coordinates: { lat: 41.9, lon: 12.5 } },
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        category: 'city',
        currency: '',
    };

    it('leaves budget as null when left blank, instead of defaulting to 0', () => {
        const result = createItinerarySchema.safeParse({ ...baseItinerary, budget: '' });
        expect(result.success).toBe(true);
        expect(result.data.budget).toBeNull();
    });

    it('still parses a valid numeric budget', () => {
        const result = createItinerarySchema.safeParse({ ...baseItinerary, budget: '500' });
        expect(result.success).toBe(true);
        expect(result.data.budget).toBe(500);
    });

    // Regression: a budget of -50 was accepted and saved.
    it('refuses a negative budget, saying it cannot be negative', () => {
        const result = createItinerarySchema.safeParse({ ...baseItinerary, budget: '-50' });
        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.amountNotNegative');
    });

    it('accepts a budget of zero', () => {
        const result = createItinerarySchema.safeParse({ ...baseItinerary, budget: '0' });
        expect(result.success).toBe(true);
        expect(result.data.budget).toBe(0);
    });
});

describe('vanLogEntrySchema pricePerLiter', () => {
    const baseEntry = { title: '', amount: '60', currency: 'EUR', entryDate: '2026-08-27' };

    it('parses the string input into a number on a fuel entry', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'fuel', pricePerLiter: '1.799' });

        expect(result.success).toBe(true);
        expect(result.data.pricePerLiter).toBe(1.799);
    });

    it('rejects a pricePerLiter on a non-fuel entry', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'parking', pricePerLiter: '1.799' });

        expect(result.success).toBe(false);
    });

    it('leaves pricePerLiter as null when left blank', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'fuel', pricePerLiter: '' });

        expect(result.success).toBe(true);
        expect(result.data.pricePerLiter).toBeNull();
    });
});

// Regression: a negative amount passed the form and was only stopped by the browser or the API.
describe('vanLogEntrySchema amount', () => {
    const baseEntry = { title: '', category: 'parking', currency: 'EUR', entryDate: '2026-08-27' };

    it('rejects a negative amount, saying it has to be above zero', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, amount: '-5' });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.amountPositive');
    });

    // Regression: an expense of 0 was saved, then showed with no amount in the list and as "0.00"
    // with no currency in the month.
    it('rejects an amount of zero, saying it has to be above zero', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, amount: '0,00' });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.amountPositive');
    });

    it('accepts a positive amount', () => {
        expect(vanLogEntrySchema.safeParse({ ...baseEntry, amount: '12.5' }).data.amount).toBe(12.5);
    });

    // Regression: the amount of an expense could be deleted and saved, and an empty one only asked
    // for its category.
    it('needs an amount, and says so along with the rest that is missing', () => {
        const messagesOf = (entry) => vanLogEntrySchema.safeParse(entry).error.issues.map(({ message }) => message);

        expect(messagesOf({ ...baseEntry, category: 'groceries', amount: '' })).toEqual(['validation.amountRequired']);
        expect(messagesOf({ ...baseEntry, category: '', amount: '' })).toEqual(
            expect.arrayContaining(['validation.chooseCategory', 'validation.amountRequired']));
    });

    it('accepts without an amount what is often free', () => {
        expect(vanLogEntrySchema.safeParse({ ...baseEntry, category: 'water_fresh', amount: '' }).success).toBe(true);
    });
});

// Regression: a phone keyboard in Spanish types "12,50", which read as no number at all, and the
// expense was saved with no amount without a word.
describe('amounts typed with a decimal comma', () => {
    const baseEntry = { title: '', category: 'fuel', currency: 'EUR', entryDate: '2026-08-27' };

    it('reads the amount and the price per litre of an expense written with a comma', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, amount: '12,50', pricePerLiter: '1,659' });

        expect(result.data).toMatchObject({ amount: 12.5, pricePerLiter: 1.659 });
    });

    it('turns down an amount that is not a number instead of saving the expense without one', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, amount: '12€' });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.numberInvalid');
    });

    it('still says a negative amount written with a comma has to be above zero', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, amount: '-1,5' });

        expect(result.error.issues[0].message).toBe('validation.amountPositive');
    });

    it('reads a supply amount written with a comma', () => {
        const result = supplyItemSchema.safeParse({ name: 'Arroz', category: 'food', amount: '1,5', unit: 'kg' });

        expect(result.data.amount).toBe(1.5);
    });
});

// Regression: a copy of an official route could not be saved after editing it, as its title was longer than allowed.
describe('createItinerarySchema title and description', () => {
    const baseItinerary = {
        title: 'A weekend in Rome',
        destination: { name: 'Rome', label: 'Rome, Italy', coordinates: { lat: 41.9, lon: 12.5 } },
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        category: 'city',
        currency: '',
    };

    it('accepts a title and a description as long as those of the official routes', () => {
        const result = createItinerarySchema.safeParse({ ...baseItinerary, budget: '', title: 'a'.repeat(95), description: 'a'.repeat(546) });

        expect(result.success).toBe(true);
    });

    it('rejects those past the limit', () => {
        const isValid = (fields) => createItinerarySchema.safeParse({ ...baseItinerary, budget: '', ...fields }).success;

        expect(isValid({ title: 'a'.repeat(TRIP_TITLE_MAX_LENGTH + 1) })).toBe(false);
        expect(isValid({ description: 'a'.repeat(TRIP_DESCRIPTION_MAX_LENGTH + 1) })).toBe(false);
    });
});
