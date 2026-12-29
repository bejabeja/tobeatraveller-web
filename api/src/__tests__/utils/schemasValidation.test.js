import { describe, it, expect } from 'vitest';
import {
    signupSchema, loginSchema, changePasswordSchema, resetPasswordSchema, vanLogEntrySchema,
    createItineraryDataSchema, updateItineraryDataSchema,
    registerPushTokenSchema, createVanLogEntrySchema, vanLogEntrySchema as vanLogUpdateSchema,
    declaredCountriesSchema, contactSchema, updateLanguageSchema, updateUserTierSchema,
    createPackingListSchema, packingListSchema, updatePackingListSchema, createCheckoutSessionSchema,
    reportSchema, reportDecisionSchema, feedbackSchema, feedbackStatusSchema, generateSmartItinerarySchema, lifeDiaryEntrySchema, supplyItemSchema, itineraryFiltersQuerySchema,
    itineraryIdParamSchema, userIdParamSchema,
} from '../../utils/schemasValidation.js';

const validSignupData = {
    username: 'traveller',
    email: 'traveller@example.com',
    confirmPassword: '      ',
    termsAccepted: true,
    ageConfirmed: true,
};

// Regression coverage: a password made only of spaces used to satisfy the minimum length,
// since length alone was checked and the value was never trimmed. Signup would
// succeed with a password nobody could reasonably type back (whitespace-only).
describe('signupSchema rejects whitespace-only passwords', () => {
    it('fails when the password is only spaces, even if it reaches the minimum length', () => {
        const result = signupSchema.safeParse({ ...validSignupData, password: '        ' });

        expect(result.success).toBe(false);
    });

    it('still accepts a normal password of at least 8 characters', () => {
        const result = signupSchema.safeParse({
            ...validSignupData,
            password: 'abcdefgh',
            confirmPassword: 'abcdefgh',
        });

        expect(result.success).toBe(true);
    });
});

// The apps stopped asking to type the password twice; installed versions still send both.
describe('signupSchema password confirmation', () => {
    it('accepts a signup without the password typed twice', () => {
        expect(signupSchema.safeParse({ ...validSignupData, confirmPassword: undefined, password: 'abcdefgh' }).success).toBe(true);
    });

    it('still refuses a confirmation that does not match, from an app that sends one', () => {
        const result = signupSchema.safeParse({ ...validSignupData, password: 'abcdefgh', confirmPassword: 'abcdefgi' });

        expect(result.error.issues[0].message).toBe('validation.passwordsMismatch');
    });
});

describe('password minimum length', () => {
    const signupWith = (password) => signupSchema.safeParse({ ...validSignupData, password, confirmPassword: password });

    it('asks for 8 characters to sign up, not 6', () => {
        expect(signupWith('abcdefg').error.issues[0].message).toBe('validation.passwordMin');
        expect(signupWith('abcdefgh').success).toBe(true);
    });

    it('asks for 8 characters to reset a password', () => {
        const token = 'a'.repeat(64);

        expect(resetPasswordSchema.safeParse({ token, newPassword: 'abcdefg' }).success).toBe(false);
        expect(resetPasswordSchema.safeParse({ token, newPassword: 'abcdefgh' }).success).toBe(true);
    });

    it('asks for 8 characters to change a password', () => {
        expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'abcdefg' }).success).toBe(false);
        expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'abcdefgh' }).success).toBe(true);
    });

    // Regression-in-waiting: accounts made when the minimum was 6 must still be able to sign in.
    it('lets someone sign in with the 6-character password they created years ago', () => {
        expect(loginSchema.safeParse({ email: 'ana@example.com', password: 'abc123' }).success).toBe(true);
    });

    it('still asks for a password to sign in', () => {
        expect(loginSchema.safeParse({ email: 'ana@example.com', password: '' }).error.issues[0].message).toBe('validation.passwordRequired');
    });
});

describe('vanLogEntrySchema restricts pricePerLiter to the fuel category', () => {
    const baseEntry = { title: null, amount: 60, currency: 'EUR', location: null, notes: null, entryDate: '2026-08-27' };

    it('accepts a pricePerLiter on a fuel entry', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'fuel', pricePerLiter: 1.799 });

        expect(result.success).toBe(true);
    });

    it('rejects a pricePerLiter on a non-fuel entry', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'parking', pricePerLiter: 1.799 });

        expect(result.success).toBe(false);
    });

    it('accepts a fuel entry with no pricePerLiter at all', () => {
        const result = vanLogEntrySchema.safeParse({ ...baseEntry, category: 'fuel', pricePerLiter: null });

        expect(result.success).toBe(true);
    });
});

describe('vanLogEntrySchema takes the odometer of a fill-up', () => {
    const fillUp = { title: null, amount: 60, currency: 'EUR', location: null, notes: null, entryDate: '2026-08-27', category: 'fuel' };

    it('accepts the km the odometer read', () => {
        expect(vanLogEntrySchema.safeParse({ ...fillUp, odometerKm: 182450 }).data.odometerKm).toBe(182450);
    });

    it('refuses a negative reading or one with decimals', () => {
        expect(vanLogEntrySchema.safeParse({ ...fillUp, odometerKm: -1 }).success).toBe(false);
        expect(vanLogEntrySchema.safeParse({ ...fillUp, odometerKm: 1200.5 }).success).toBe(false);
    });

    it('refuses an odometer on something that is not fuel', () => {
        expect(vanLogEntrySchema.safeParse({ ...fillUp, category: 'parking', odometerKm: 182450 }).success).toBe(false);
    });
});

// Regression coverage: createItinerary/updateItinerary used to JSON.parse the
// request body straight into the service with no validation at all, so a
// malformed or malicious payload (bad dates, an out-of-range category, a
// non-numeric budget) reached the repository untouched.
describe('createItineraryDataSchema', () => {
    const baseItinerary = {
        title: 'A weekend in Rome',
        location: { name: 'Rome', label: 'Rome, Italy', lat: 41.9, lon: 12.5 },
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        numberOfPeople: 2,
        category: 'family',
        currency: 'EUR',
    };

    // Regression: a copy of an official route was refused when edited, as its description was longer than allowed.
    it('accepts a description of up to 1000 characters', () => {
        const isValid = (length) => createItineraryDataSchema.safeParse({ ...baseItinerary, description: 'a'.repeat(length) }).success;

        expect(isValid(1000)).toBe(true);
        expect(isValid(1001)).toBe(false);
    });

    // Every trip is in a van: "road trip" repeated "by van" and is no longer a category.
    it('refuses road trip as a category', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, category: 'roadtrip' });

        expect(result.success).toBe(false);
    });

    it('accepts an experience without dates when it says how many days it lasts', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, source: 'experience', startDate: null, endDate: null, totalDays: 5 });

        expect(result.success).toBe(true);
    });

    it('rejects an experience with neither dates nor how many days it lasts', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, source: 'experience', startDate: null, endDate: null });

        expect(result.success).toBe(false);
    });

    it('rejects a regular trip without dates', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, startDate: null, endDate: null, totalDays: 5 });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.dateRequired');
    });

    it('rejects a start date without an end date', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, source: 'experience', endDate: null, totalDays: 5 });

        expect(result.success).toBe(false);
    });

    it('accepts a well-formed itinerary with no places', () => {
        const result = createItineraryDataSchema.safeParse(baseItinerary);

        expect(result.success).toBe(true);
        expect(result.data.places).toEqual([]);
    });

    it('rejects an end date before the start date', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, endDate: '2025-12-31' });

        expect(result.success).toBe(false);
    });

    it('rejects a category outside the known list', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, category: 'not-a-real-category' });

        expect(result.success).toBe(false);
    });

    it('leaves budget as null instead of defaulting to 0 when left blank', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, budget: '' });

        expect(result.success).toBe(true);
        expect(result.data.budget).toBeNull();
    });

    it('parses a numeric-string budget', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, budget: '500' });

        expect(result.success).toBe(true);
        expect(result.data.budget).toBe(500);
    });

    // Regression: a budget past the DECIMAL(10,2) column failed the save with a 500.
    it('refuses a budget too large for the column, saying it is too long', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, budget: 1e9 });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.tooLong');
    });

    // Regression: a budget of -50 was accepted and saved.
    it('refuses a negative budget, saying it cannot be negative', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, budget: -50 });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.amountNotNegative');
    });

    it('keeps an explicit zero budget instead of treating it as blank', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, budget: 0 });

        expect(result.success).toBe(true);
        expect(result.data.budget).toBe(0);
    });

    it('accepts the experience source used by the AI trip planner', () => {
        const result = createItineraryDataSchema.safeParse({ ...baseItinerary, source: 'experience' });

        expect(result.success).toBe(true);
        expect(result.data.source).toBe('experience');
    });

    it('rejects a place missing its infoPlace', () => {
        const result = createItineraryDataSchema.safeParse({
            ...baseItinerary,
            places: [{ orderIndex: 0, dayNumber: 1 }],
        });

        expect(result.success).toBe(false);
    });

    it('defaults a place with no dayNumber to day 1', () => {
        const result = createItineraryDataSchema.safeParse({
            ...baseItinerary,
            places: [{ orderIndex: 0, infoPlace: { name: 'Colosseum', lat: 41.89, lon: 12.49 } }],
        });

        expect(result.success).toBe(true);
        expect(result.data.places[0].dayNumber).toBe(1);
    });
});

describe('updateItineraryDataSchema', () => {
    const baseItinerary = {
        title: 'A weekend in Rome',
        location: { name: 'Rome', label: 'Rome, Italy', lat: 41.9, lon: 12.5 },
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        numberOfPeople: 2,
        category: 'family',
        currency: 'EUR',
    };

    it('accepts an existing place carrying its real id', () => {
        const result = updateItineraryDataSchema.safeParse({
            ...baseItinerary,
            places: [{ id: '123e4567-e89b-12d3-a456-426614174000', orderIndex: 0, infoPlace: { name: 'Colosseum', lat: 41.89, lon: 12.49 } }],
        });

        expect(result.success).toBe(true);
    });

    // Regression: the API sends coordinates as Postgres returns them, as text, and a trip
    // planned with AI was refused when saved back as it came ("validation.invalid", location).
    it('accepts the coordinates as text, as the API itself sends them', () => {
        const result = updateItineraryDataSchema.safeParse({
            ...baseItinerary,
            location: { name: 'Lagos', label: 'Lagos, Portugal', lat: '37.102796', lon: '-8.672869' },
            places: [{ orderIndex: 0, infoPlace: { name: 'Praia da Rocha', lat: '37.124500', lon: '-8.539500' } }],
        });

        expect(result.success).toBe(true);
        expect(result.data.location).toMatchObject({ lat: 37.102796, lon: -8.672869 });
        expect(result.data.places[0].infoPlace).toMatchObject({ lat: 37.1245, lon: -8.5395 });
    });

    it('still refuses coordinates that are not a number or are out of range', () => {
        const notANumber = updateItineraryDataSchema.safeParse({ ...baseItinerary, location: { ...baseItinerary.location, lat: 'north' } });
        const outOfRange = updateItineraryDataSchema.safeParse({ ...baseItinerary, location: { ...baseItinerary.location, lat: '123' } });

        expect(notANumber.success).toBe(false);
        expect(outOfRange.success).toBe(false);
    });

    // Without it in the schema the request to remove the cover was dropped before reaching the service.
    it('keeps the request to remove the cover photo', () => {
        const result = updateItineraryDataSchema.safeParse({ ...baseItinerary, removePhoto: true });

        expect(result.success).toBe(true);
        expect(result.data.removePhoto).toBe(true);
    });

    it('accepts keepImageIds for gallery diffing', () => {
        const result = updateItineraryDataSchema.safeParse({ ...baseItinerary, keepImageIds: ['abc', 'def'] });

        expect(result.success).toBe(true);
    });
});

describe('resetPasswordSchema rejects whitespace-only passwords', () => {
    it('fails when newPassword is only spaces', () => {
        const result = resetPasswordSchema.safeParse({
            token: 'a'.repeat(64),
            newPassword: '        ',
        });

        expect(result.success).toBe(false);
    });

    it('still accepts a normal newPassword of at least 8 characters', () => {
        const result = resetPasswordSchema.safeParse({
            token: 'a'.repeat(64),
            newPassword: 'abcdefgh',
        });

        expect(result.success).toBe(true);
    });
});

describe('registerPushTokenSchema for a browser', () => {
    const browser = {
        token: 'https://fcm.googleapis.com/fcm/send/abc', platform: 'web', locale: 'es', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    };

    it.each([
        'https://fcm.googleapis.com/fcm/send/abc',
        'https://updates.push.services.mozilla.com/wpush/v2/abc',
        'https://web.push.apple.com/abc',
        'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ])('accepts the address %s', (token) => {
        expect(registerPushTokenSchema.safeParse({ ...browser, token }).success).toBe(true);
    });

    // The API calls that address: any other could point it at a machine of ours.
    it.each([
        'http://fcm.googleapis.com/fcm/send/abc',
        'https://localhost/abc',
        'https://fcm.googleapis.com.evil.com/abc',
        'https://fcm.googleapis.com:8443/abc',
        'https://evil.com/?fcm.googleapis.com',
        'not an address',
    ])('rejects the address %s', (token) => {
        expect(registerPushTokenSchema.safeParse({ ...browser, token }).success).toBe(false);
    });

    it('rejects a browser without the keys to encrypt its pushes', () => {
        expect(registerPushTokenSchema.safeParse({ ...browser, keys: undefined }).success).toBe(false);
        expect(registerPushTokenSchema.safeParse({ ...browser, keys: { p256dh: 'short', auth: 'short' } }).success).toBe(false);
    });
});

describe('registerPushTokenSchema', () => {
    it('accepts an Expo push token and defaults the locale to English', () => {
        const result = registerPushTokenSchema.safeParse({ token: 'ExponentPushToken[abc123]', platform: 'ios' });

        expect(result.success).toBe(true);
        expect(result.data.locale).toBe('en');
    });

    it('rejects a token that is not an Expo push token', () => {
        const result = registerPushTokenSchema.safeParse({ token: 'fcm-raw-device-token', platform: 'android' });

        expect(result.success).toBe(false);
    });

    // Regression: without a max length, a longer token passed validation and
    // then failed on the VARCHAR(255) column as a 500 instead of a 400.
    it('rejects a token longer than the column that stores it', () => {
        const token = `ExponentPushToken[${'a'.repeat(250)}]`;

        const result = registerPushTokenSchema.safeParse({ token, platform: 'android' });

        expect(result.success).toBe(false);
    });

    it('rejects a platform other than ios or android', () => {
        const result = registerPushTokenSchema.safeParse({ token: 'ExponentPushToken[abc123]', platform: 'web' });

        expect(result.success).toBe(false);
    });
});

describe('client-generated ids on create schemas', () => {
    const entry = { category: 'fuel', entryDate: '2026-09-01', amount: 40 };

    it('keeps a valid uuid on create', () => {
        const id = '8a6e0804-2bd0-4672-b79d-d97027f9071a';

        const result = createVanLogEntrySchema.safeParse({ ...entry, id });

        expect(result.data.id).toBe(id);
    });

    it('rejects an id that is not a uuid', () => {
        const result = createVanLogEntrySchema.safeParse({ ...entry, id: 'not-a-uuid' });

        expect(result.success).toBe(false);
    });

    it('still applies the fuel-only price rule on create', () => {
        const result = createVanLogEntrySchema.safeParse({ ...entry, category: 'groceries', pricePerLiter: 1.5 });

        expect(result.error.issues[0].message).toBe('validation.pricePerLiterFuelOnly');

        expect(result.success).toBe(false);
    });

    it('drops any id sent on update, where the id comes from the URL', () => {
        const result = vanLogUpdateSchema.safeParse({ ...entry, id: '8a6e0804-2bd0-4672-b79d-d97027f9071a' });

        expect(result.data.id).toBeUndefined();
    });
});

describe('declaredCountriesSchema', () => {
    it('accepts ISO country codes, in any case', () => {
        const result = declaredCountriesSchema.safeParse({ countries: ['jp', 'TH'] });

        expect(result.success).toBe(true);
        expect(result.data.countries).toEqual(['JP', 'TH']);
    });

    it('accepts an empty list, to clear them all', () => {
        expect(declaredCountriesSchema.safeParse({ countries: [] }).success).toBe(true);
    });

    it('rejects a code that is not a country', () => {
        const result = declaredCountriesSchema.safeParse({ countries: ['JP', 'ZZ'] });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('Unknown country');
    });

    it('rejects anything that is not a list of codes', () => {
        expect(declaredCountriesSchema.safeParse({ countries: 'JP' }).success).toBe(false);
        expect(declaredCountriesSchema.safeParse({}).success).toBe(false);
    });

    it('rejects more entries than there are countries', () => {
        expect(declaredCountriesSchema.safeParse({ countries: Array(300).fill('JP') }).success).toBe(false);
    });
});

describe('language', () => {
    const validSignup = { ...validSignupData, password: 'secret123', confirmPassword: 'secret123' };
    const validContact = { name: 'Jane', email: 'jane@example.com', reason: 'other', subject: 'Hello', message: 'A message long enough' };

    it('takes the language of the app on signup, and allows leaving it out', () => {
        expect(signupSchema.safeParse({ ...validSignup, language: 'es' }).data.language).toBe('es');
        expect(signupSchema.safeParse(validSignup).success).toBe(true);
    });

    it('rejects a language the apps are not translated into', () => {
        expect(signupSchema.safeParse({ ...validSignup, language: 'pt' }).success).toBe(false);
        expect(contactSchema.safeParse({ ...validContact, language: 'pt' }).success).toBe(false);
        expect(updateLanguageSchema.safeParse({ language: 'pt' }).success).toBe(false);
    });

    it('requires the language when changing it', () => {
        expect(updateLanguageSchema.safeParse({}).success).toBe(false);
        expect(updateLanguageSchema.safeParse({ language: 'en' }).success).toBe(true);
    });
});

// Regression: codes were capped at 20 characters while a code is its owner's
// username (up to 50), so being invited by someone with a long name made the
// whole signup fail.
describe('signupSchema referral code', () => {
    const validSignup = { ...validSignupData, password: 'abcdefgh', confirmPassword: 'abcdefgh' };

    it('accepts a code as long as the longest username', () => {
        const result = signupSchema.safeParse({ ...validSignup, referralCode: 'a'.repeat(50) });

        expect(result.success).toBe(true);
    });

    it('rejects a code longer than any username', () => {
        const result = signupSchema.safeParse({ ...validSignup, referralCode: 'a'.repeat(51) });

        expect(result.success).toBe(false);
    });
});

describe('updateUserTierSchema', () => {
    it('takes a gift of premium for one of the offered durations, or with no end', () => {
        expect(updateUserTierSchema.safeParse({ tier: 'premium', months: 3 }).success).toBe(true);
        expect(updateUserTierSchema.safeParse({ tier: 'premium' }).success).toBe(true);
    });

    it('rejects a duration that is not offered', () => {
        expect(updateUserTierSchema.safeParse({ tier: 'premium', months: 7 }).success).toBe(false);
    });

    it('rejects a duration on the free tier', () => {
        expect(updateUserTierSchema.safeParse({ tier: 'free', months: 3 }).success).toBe(false);
    });
});

// Regression: the apps translate their own validation messages, but when the
// API turned something down its English message reached the person as is.
describe('messages a person can run into', () => {
    it('are the translation keys the apps share', () => {
        const result = signupSchema.safeParse({ ...validSignupData, username: 'a b', email: 'nope' });

        expect(result.error.issues.map((issue) => issue.message)).toEqual(
            expect.arrayContaining(['validation.usernameNoSpaces', 'validation.emailInvalid'])
        );
    });

    it('fall back to a shared key instead of Zod\'s English default', () => {
        const result = contactSchema.safeParse({ name: 'Ana', email: 'ana@example.com', reason: 'bug', subject: 'Hola' });

        expect(result.error.issues[0].message).toBe('validation.required');
    });
});

describe('contactSchema reason', () => {
    const validContact = { name: 'Jane', email: 'jane@example.com', subject: 'Hello', message: 'A message long enough' };

    it.each(['payment', 'account', 'bug', 'idea', 'feedback', 'other'])('accepts %s', (reason) => {
        expect(contactSchema.safeParse({ ...validContact, reason }).success).toBe(true);
    });

    it('asks to pick one when it is missing', () => {
        expect(contactSchema.safeParse(validContact).error.issues[0].message).toBe('validation.reasonRequired');
    });

    it('rejects a reason that is not offered', () => {
        expect(contactSchema.safeParse({ ...validContact, reason: 'spam' }).error.issues[0].message).toBe('validation.reasonRequired');
    });
});

describe('packing list schemas', () => {
    it('starts a list with no template when none is given', () => {
        expect(createPackingListSchema.parse({ name: '  Invierno  ' })).toEqual({ name: 'Invierno', items: [] });
    });

    it('asks for a name', () => {
        expect(packingListSchema.safeParse({ name: '   ' }).error.issues[0].message).toBe('validation.nameRequired');
    });

    it('keeps the name within what the database holds', () => {
        expect(packingListSchema.safeParse({ name: 'a'.repeat(61) }).success).toBe(false);
    });

    it('only takes the packing categories for a template', () => {
        expect(createPackingListSchema.safeParse({ name: 'Surf', items: [{ category: 'surf', name: 'Tabla' }] }).success).toBe(false);
    });

    it('links a list to a trip, or takes it off with null', () => {
        const tripId = '8a6e0804-2bd0-4672-b79d-d97027f9071a';
        expect(updatePackingListSchema.parse({ itineraryId: tripId })).toEqual({ itineraryId: tripId });
        expect(updatePackingListSchema.parse({ itineraryId: null })).toEqual({ itineraryId: null });
        expect(updatePackingListSchema.safeParse({ itineraryId: 'not-a-trip' }).success).toBe(false);
    });

    it('asks for something to change', () => {
        expect(updatePackingListSchema.safeParse({}).success).toBe(false);
    });
});

describe('createCheckoutSessionSchema', () => {
    it('starts the free trial unless the client says otherwise, so older clients keep working', () => {
        expect(createCheckoutSessionSchema.parse({ plan: 'monthly' })).toEqual({ plan: 'monthly', startTrial: true });
    });

    it('lets the traveller subscribe right away without the trial', () => {
        expect(createCheckoutSessionSchema.parse({ plan: 'annual', startTrial: false }).startTrial).toBe(false);
    });

    it('rejects a startTrial that is not a boolean', () => {
        expect(createCheckoutSessionSchema.safeParse({ plan: 'annual', startTrial: 'no' }).success).toBe(false);
    });
});

// The id of an official route as seeded in the database: hex, but not a standard uuid.
const SEEDED_ROUTE_ID = 'a0000001-0000-0000-0000-000000000001';

describe('ids taken from the address', () => {
    it('accepts the ids of the routes and users seeded in the database', () => {
        expect(itineraryIdParamSchema.safeParse(SEEDED_ROUTE_ID).success).toBe(true);
        expect(userIdParamSchema.safeParse(SEEDED_ROUTE_ID).success).toBe(true);
    });

    it('rejects what is not an id', () => {
        expect(itineraryIdParamSchema.safeParse('abc').success).toBe(false);
        expect(itineraryIdParamSchema.safeParse("1' OR '1'='1").success).toBe(false);
    });
});

describe('reportSchema', () => {
    const report = { targetType: 'comment', targetId: '0a5f8d67-e58e-4eb0-b224-1b86cf215060', reason: 'spam' };

    it('accepts a report without details', () => {
        expect(reportSchema.safeParse(report).success).toBe(true);
    });

    it('rejects a reason that is not one of the list', () => {
        expect(reportSchema.safeParse({ ...report, reason: 'dislike' }).success).toBe(false);
    });

    it('rejects a target that is not an id', () => {
        expect(reportSchema.safeParse({ ...report, targetId: 'abc' }).success).toBe(false);
    });

    // Regression: zod 4 checks the version digits of a uuid, and the official routes seeded
    // in the database have ids without them, so they could no longer be reported or opened.
    it('accepts the ids of the official routes seeded in the database', () => {
        expect(reportSchema.safeParse({ ...report, targetId: SEEDED_ROUTE_ID }).success).toBe(true);
    });

    // The law asks that a notice about illegal content explains why it is illegal.
    it('asks for an explanation when the reason is illegal content', () => {
        const withoutDetails = reportSchema.safeParse({ ...report, reason: 'illegal' });
        const withDetails = reportSchema.safeParse({ ...report, reason: 'illegal', details: 'It sells counterfeit goods' });

        expect(withoutDetails.success).toBe(false);
        expect(withoutDetails.error.issues[0].message).toBe('validation.reportIllegalNeedsDetails');
        expect(withDetails.success).toBe(true);
    });
});

describe('reportDecisionSchema', () => {
    it('accepts the three decisions and rejects anything else', () => {
        expect(['remove', 'dismiss', 'resolve'].every((decision) => reportDecisionSchema.safeParse({ decision }).success)).toBe(true);
        expect(reportDecisionSchema.safeParse({ decision: 'ban' }).success).toBe(false);
    });
});


// Regression: each of these reached Postgres and answered 500 (invalid date, numeric overflow,
// no ceiling on what one request could ask for).
describe('values the database would refuse', () => {
    const validTrip = {
        title: 'Alps', location: { name: 'Chamonix', lat: 45.9, lon: 6.8 }, startDate: '2026-05-01', endDate: '2026-05-10',
        numberOfPeople: 2, category: 'nature', places: [],
    };
    const validEntry = { category: 'fuel', entryDate: '2026-05-01', amount: 40 };

    it.each([['abc'], ['2026-02-30']])('rejects the trip date %s', (date) => {
        expect(createItineraryDataSchema.safeParse({ ...validTrip, startDate: date, endDate: '2026-12-31' }).success).toBe(false);
    });

    it('rejects a van log entry on a date that does not exist, and accepts a real one', () => {
        expect(vanLogEntrySchema.safeParse({ ...validEntry, entryDate: '2026-02-30' }).success).toBe(false);
        expect(vanLogEntrySchema.safeParse(validEntry).success).toBe(true);
    });

    it('rejects a diary entry on a date that does not exist', () => {
        expect(lifeDiaryEntrySchema.safeParse({ entryDate: 'abc' }).success).toBe(false);
    });

    it('rejects an amount that overflows the money column', () => {
        expect(vanLogEntrySchema.safeParse({ ...validEntry, amount: 1e9 }).success).toBe(false);
    });

    // Regression: an expense of 0 was saved, then showed with no amount in the list and as "0.00"
    // with no currency in the month.
    it('rejects an expense of zero', () => {
        const result = vanLogEntrySchema.safeParse({ ...validEntry, amount: 0 });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.amountPositive');
    });

    // Regression: the amount of an expense could be deleted and saved.
    it('needs an amount, except for what is often free', () => {
        const expense = vanLogEntrySchema.safeParse({ ...validEntry, amount: null });

        expect(expense.error.issues[0]).toMatchObject({ message: 'validation.amountRequired', path: ['amount'] });
        expect(vanLogEntrySchema.safeParse({ ...validEntry, category: 'water_fresh', amount: null }).success).toBe(true);
    });

    it('rejects coordinates outside the globe', () => {
        expect(createItineraryDataSchema.safeParse({ ...validTrip, location: { name: 'X', lat: 1000, lon: 0 } }).success).toBe(false);
        expect(createItineraryDataSchema.safeParse({ ...validTrip, location: { name: 'X', lat: 0, lon: 181 } }).success).toBe(false);
    });

    it('rejects a trip with an absurd number of places', () => {
        const place = { orderIndex: 0, infoPlace: { name: 'P', lat: 1, lon: 1 } };

        expect(createItineraryDataSchema.safeParse({ ...validTrip, places: Array.from({ length: 101 }, () => place) }).success).toBe(false);
    });

    it('turns a currency code into upper case and rejects one with digits', () => {
        expect(vanLogEntrySchema.parse({ ...validEntry, currency: 'eur' }).currency).toBe('EUR');
        expect(vanLogEntrySchema.safeParse({ ...validEntry, currency: 'ab1' }).success).toBe(false);
    });

    it('rejects a supply amount that rounds to zero in its column', () => {
        expect(supplyItemSchema.safeParse({ name: 'Rice', unit: 'kg', amount: 0.004 }).success).toBe(false);
    });
});

describe('generateSmartItinerarySchema', () => {
    it('takes the places already in the plan, with their day, for the AI to plan around', () => {
        const result = generateSmartItinerarySchema.safeParse({ destination: 'Asturias', days: 4, keepPlaces: [{ name: 'Lagos de Covadonga', dayNumber: 2 }] });

        expect(result.success).toBe(true);
        expect(result.data.keepPlaces).toEqual([{ name: 'Lagos de Covadonga', dayNumber: 2 }]);
    });

    it('puts a kept place name on one line, so it cannot break the list of places the AI reads', () => {
        const result = generateSmartItinerarySchema.safeParse({ destination: 'Asturias', days: 4, keepPlaces: [{ name: 'Lagos\nde   Covadonga', dayNumber: 2 }] });

        expect(result.data.keepPlaces[0].name).toBe('Lagos de Covadonga');
    });

    it('turns down a plan with more places kept than a route can hold', () => {
        const keepPlaces = Array.from({ length: 101 }, (_, index) => ({ name: `Place ${index}`, dayNumber: 1 }));

        expect(generateSmartItinerarySchema.safeParse({ destination: 'Asturias', days: 4, keepPlaces }).success).toBe(false);
    });

    it('accepts what the apps send', () => {
        expect(generateSmartItinerarySchema.safeParse({ destination: 'Lisbon', days: 5, pace: 'normal', category: 'city' }).success).toBe(true);
    });

    // Regression: the web forms send the travellers as text and an unchosen currency as an empty
    // string, and the schema refused both, so generating with AI failed with a 400 on the web.
    it('accepts what the web forms send: travellers as text and no currency yet', () => {
        const result = generateSmartItinerarySchema.safeParse({ destination: 'Lisbon', days: 5, numberOfTravellers: '2', currency: '', budget: '' });

        expect(result.success).toBe(true);
        expect(result.data.numberOfTravellers).toBe(2);
    });

    it('accepts no travellers when the form leaves it empty', () => {
        expect(generateSmartItinerarySchema.safeParse({ destination: 'Lisbon', days: 5, numberOfTravellers: '' }).success).toBe(true);
    });

    it('accepts where the destination is on the map', () => {
        const result = generateSmartItinerarySchema.safeParse({ destination: 'Cabrales', days: 2, destinationCoordinates: { lat: 43.3, lon: -4.82 } });

        expect(result.data.destinationCoordinates).toEqual({ lat: 43.3, lon: -4.82 });
    });

    it.each([
        ['a negative number of days', { destination: 'Lisbon', days: -3 }],
        ['travellers that are not a number', { destination: 'Lisbon', days: 3, numberOfTravellers: 'many' }],
        ['a currency that is not three letters', { destination: 'Lisbon', days: 3, currency: 'R$ ' }],
        ['days that are not a number', { destination: 'Lisbon', days: 'many' }],
        ['a destination that is not text', { destination: { a: 1 }, days: 3 }],
        ['an intention that is pages long', { destination: 'Lisbon', days: 3, intention: 'x'.repeat(501) }],
        ['a destination off the map', { destination: 'Lisbon', days: 3, destinationCoordinates: { lat: 120, lon: 0 } }],
    ])('rejects %s', (_case, body) => {
        expect(generateSmartItinerarySchema.safeParse(body).success).toBe(false);
    });
});

describe('itineraryFiltersQuerySchema', () => {
    it('gives the defaults for an empty query', () => {
        expect(itineraryFiltersQuerySchema.parse({})).toMatchObject({ category: 'all', destination: '', sortBy: 'recent', withVehicle: false });
    });

    it('turns the numbers, dates and flag into the types the query needs', () => {
        const filters = itineraryFiltersQuerySchema.parse({ budgetMin: '100', durationMax: '7', startDateMin: '2026-05-01', withVehicle: 'true' });

        expect(filters).toMatchObject({ budgetMin: 100, durationMax: 7, withVehicle: true });
        expect(filters.startDateMin).toBeInstanceOf(Date);
    });

    it('treats an empty box as no filter', () => {
        const filters = itineraryFiltersQuerySchema.parse({ budgetMin: '', startDateMin: '', search: '' });

        expect(filters.budgetMin).toBeUndefined();
        expect(filters.startDateMin).toBeUndefined();
        expect(filters.search).toBeUndefined();
    });

    // Regression: each of these reached Postgres and answered 500.
    it.each([
        ['a number that is not one', { durationMin: 'abc' }],
        ['a date that does not exist', { startDateMin: 'abc' }],
        ['a list where text is expected', { category: ['a', 'b'] }],
    ])('rejects %s', (_case, query) => {
        expect(itineraryFiltersQuerySchema.safeParse(query).success).toBe(false);
    });

    it('falls back to the default order for one that does not exist, and drops unknown keys', () => {
        const filters = itineraryFiltersQuerySchema.parse({ sortBy: 'constructor', viewerId: 'someone-else' });

        expect(filters.sortBy).toBe('recent');
        expect(filters).not.toHaveProperty('viewerId');
    });

    it('accepts the featured order, the one Explore opens with', () => {
        expect(itineraryFiltersQuerySchema.parse({ sortBy: 'featured' }).sortBy).toBe('featured');
    });
});

describe('signupSchema campaign', () => {
    const validSignup = {
        username: 'jane', email: 'jane@example.com', password: 'longenough1', confirmPassword: 'longenough1',
        termsAccepted: true, ageConfirmed: true,
    };

    it('keeps the campaign of the link in lowercase', () => {
        const result = signupSchema.safeParse({ ...validSignup, campaign: { source: 'Instagram', medium: 'paid_social', campaign: 'Launch-2026' } });

        expect(result.data.campaign).toEqual({ source: 'instagram', medium: 'paid_social', campaign: 'launch-2026' });
    });

    it('drops a part that is not a short plain label instead of refusing the sign-up', () => {
        const result = signupSchema.safeParse({
            ...validSignup, campaign: { source: '<script>alert(1)</script>', medium: 'x'.repeat(101), campaign: 'launch' },
        });

        expect(result.success).toBe(true);
        expect(result.data.campaign).toEqual({ campaign: 'launch' });
    });

    it('still signs up when the campaign is not an object', () => {
        const result = signupSchema.safeParse({ ...validSignup, campaign: 'instagram' });

        expect(result.success).toBe(true);
        expect(result.data.campaign).toBeUndefined();
    });
});

describe('feedbackSchema', () => {
    const feedback = { kind: 'bug', message: 'The map does not load' };

    it('accepts a message without the page it was sent from', () => {
        expect(feedbackSchema.parse(feedback)).toEqual(feedback);
    });

    it('accepts each of the four kinds, "something else" included', () => {
        ['bug', 'wish', 'dislike', 'other'].forEach((kind) => expect(feedbackSchema.safeParse({ ...feedback, kind }).success).toBe(true));
    });

    it('rejects a kind that is not one of the list', () => {
        expect(feedbackSchema.safeParse({ ...feedback, kind: 'spam' }).success).toBe(false);
    });

    it('rejects a message that is only spaces around a letter', () => {
        const result = feedbackSchema.safeParse({ ...feedback, message: '   a   ' });

        expect(result.success).toBe(false);
        expect(result.error.issues[0].message).toBe('validation.feedbackTooShort');
    });

    it('rejects a message longer than the limit', () => {
        expect(feedbackSchema.safeParse({ ...feedback, message: 'a'.repeat(1001) }).success).toBe(false);
    });

    // The page is a hint for the team: a long one must not cost the person their message.
    it('cuts a page that is too long instead of rejecting the message', () => {
        const result = feedbackSchema.parse({ ...feedback, page: `/${'a'.repeat(300)}` });

        expect(result.page).toHaveLength(200);
    });
});

describe('feedbackStatusSchema', () => {
    it('accepts the statuses the team uses', () => {
        ['new', 'seen', 'done'].forEach((status) => expect(feedbackStatusSchema.safeParse({ status }).success).toBe(true));
    });

    it('rejects any other status', () => {
        expect(feedbackStatusSchema.safeParse({ status: 'deleted' }).success).toBe(false);
    });
});
