import { z } from "zod";
import { vanLogCategories, VAN_LOG_FREE_CATEGORIES, supplyCategories, supplyUnits } from "./constants/constants.js";
import { parseDecimalInput } from "./decimalInput.js";
import { VEHICLE_TYPES } from "./vehicle.js";

// Messages here are translation keys (see validationMessages.js). Fields
// without one of their own get these instead of Zod's English defaults.
z.config({
    // Undefined leaves the issue to Zod's own message: only another program can trip those.
    customError: (issue) => {
        if (issue.code === 'invalid_type' && issue.input == null) return 'validation.required';
        if (issue.code === 'too_small') return issue.minimum === 1 ? 'validation.required' : 'validation.tooShort';
        if (issue.code === 'too_big') return 'validation.tooLong';
        if (issue.code === 'invalid_format' && issue.format === 'email') return 'validation.emailInvalid';
        if (issue.code === 'invalid_type' || issue.code === 'invalid_value') return 'validation.invalid';
        return undefined;
    },
});

// Single source of truth for itinerary/experience visibility defaults,
// shared by web and mobile create/edit screens.
const isDecimalTextOrEmpty = (val) => !Number.isNaN(parseDecimalInput(val));

export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 50;
// The API refuses a second change sooner (api/src/utils/usernameChange.js).
export const USERNAME_CHANGE_COOLDOWN_DAYS = 30;

export const NEW_ITINERARY_DEFAULT_VISIBILITY = false;
export const EXISTING_ITINERARY_VISIBILITY_FALLBACK = true;

export const updateUserSchema = z.object({
    username: z.string()
        .min(USERNAME_MIN_LENGTH, "validation.usernameMin")
        .max(USERNAME_MAX_LENGTH, "validation.usernameMax")
        .regex(/^\S+$/, "validation.usernameNoSpaces"),
    location: z.string()
        .max(50, "validation.tooLong")
        .nullable(),
    name: z
        .string()
        .max(50, "validation.tooLong")
        .nullable(),

    about: z
        .string()
        .max(1000, "validation.tooLong")
        .nullable(),

    bio: z
        .string()
        .max(160, "validation.tooLong")
        .nullable(),
});

// A password shorter than this is guessed in minutes. Sign-in has no minimum, so
// that accounts made when it was 6 can still get in.
export const PASSWORD_MIN_LENGTH = 8;

export const signupSchema = z.object({
    email: z
        .string()
        .email("validation.emailInvalid")
        .min(1, "validation.emailRequired"),
    password: z.string()
        .min(PASSWORD_MIN_LENGTH, "validation.passwordMin")
        .refine((password) => password.trim().length >= PASSWORD_MIN_LENGTH, "validation.passwordMin"),
    // Optional; a code is its owner's username, so it's at most as long.
    referralCode: z.string().trim().max(50, "validation.tooLong").optional(),
});

export const loginSchema = z.object({
    email: z.string().email("validation.emailInvalid").min(1, "validation.emailRequired"),
    password: z.string().min(1, "validation.passwordRequired"),
});

export const forgotPasswordSchema = z.object({
    email: z.string().email("validation.emailInvalid").min(1, "validation.emailRequired"),
});

export const resetPasswordSchema = z.object({
    newPassword: z.string()
        .min(PASSWORD_MIN_LENGTH, "validation.passwordMin")
        .refine((password) => password.trim().length >= PASSWORD_MIN_LENGTH, "validation.passwordMin"),
});

export const changePasswordSchema = resetPasswordSchema.extend({
    currentPassword: z.string().min(1, "validation.currentPasswordRequired"),
});

// The official routes are saved to edit as they are: their titles reach 95 characters, and their texts 546.
export const TRIP_TITLE_MAX_LENGTH = 100;
export const TRIP_DESCRIPTION_MAX_LENGTH = 1000;

const itineraryFormSchema = z
    .object({
        imageUrl: z.string().optional(),
        title: z
            .string()
            .min(2, "validation.titleRequired")
            .max(TRIP_TITLE_MAX_LENGTH, "validation.tooLong"),

        destination: z
            .object({
                name: z.string(),
                label: z.string(),
                coordinates: z.object({
                    lat: z.number(),
                    lon: z.number(),
                }),
            }),

        description: z
            .string()
            .max(TRIP_DESCRIPTION_MAX_LENGTH, "validation.tooLong")
            .optional(),

        startDate: z
            .string(),

        endDate: z
            .string(),

        places: z
            .array(
                z.object({
                    id: z.guid().optional(),

                    dayNumber: z.number().int().min(1).default(1),

                    description: z
                        .string()
                        .max(500, "validation.tooLong")
                        .optional()
                        .or(z.literal("other")),

                    category: z
                        .string()
                        .optional(),

                    infoPlace: z.object({
                        name: z.string().min(1, "validation.placeFromList"),
                        label: z.string().optional(),
                        coordinates: z.object({
                            lat: z.number(),
                            lon: z.number(),
                        }).optional(),
                    }),
                })
            ).optional(),

        budget: z
            .string()
            .optional()
            .refine(isDecimalTextOrEmpty, "validation.numberInvalid")
            .transform(parseDecimalInput)
            .refine((budget) => budget === null || budget >= 0, "validation.amountNotNegative"),

        currency: z
            .string()
            .max(3, "validation.currencyInvalid")
            .optional()
            .default(""),

        numberOfTravellers: z
            .string()
            .optional()
            .transform(val => (val && !isNaN(Number(val)) ? parseInt(val, 10) : 1)),

        category: z
            .string()
            .nullable()
            .optional(),

        isPublic: z.boolean().default(EXISTING_ITINERARY_VISIBILITY_FALLBACK),

        vehicleType: z.enum(VEHICLE_TYPES).nullable().optional(),
    });

export const createItinerarySchema = itineraryFormSchema
    .refine((data) => data.endDate >= data.startDate, {
        message: "validation.endBeforeStart",
        path: ["endDate"],
    })
    .refine((data) => data.destination.name && data.destination.label, {
        message: "validation.destinationFromList",
        path: ["destination"]
    })
    ;

// What can be changed of a route copied without an account.
export const copiedTripSchema = itineraryFormSchema.pick({ title: true, budget: true, currency: true, places: true });

export const CONTACT_NAME_MAX_LENGTH = 100;
export const CONTACT_SUBJECT_MAX_LENGTH = 150;
export const CONTACT_MESSAGE_MAX_LENGTH = 1000;
// The order the choices are offered in: payment, with nothing charged during the beta, comes near the end.
export const CONTACT_REASONS = ["bug", "idea", "feedback", "account", "payment", "other"];

export const contactSchema = z.object({
    name: z.string().min(2, "validation.nameMin").max(CONTACT_NAME_MAX_LENGTH, "validation.tooLong"),
    email: z.string().email("validation.emailInvalid"),
    reason: z.enum(CONTACT_REASONS, { message: "validation.reasonRequired" }),
    subject: z.string().min(2, "validation.subjectMin").max(CONTACT_SUBJECT_MAX_LENGTH, "validation.tooLong"),
    message: z.string().min(10, "validation.messageMin").max(CONTACT_MESSAGE_MAX_LENGTH, "validation.tooLong"),
});

// Keep in sync with api/src/utils/schemasValidation.js's adminNoticeSchema
// (api/ has no dependency on shared/, so this is duplicated by necessity).
export const ADMIN_NOTICE_MAX_LENGTH = 500;

export const adminNoticeSchema = z.object({
    message: z.string().min(3, "validation.messageMin").max(ADMIN_NOTICE_MAX_LENGTH, "validation.tooLong"),
});

const VAN_LOG_CATEGORY_VALUES = vanLogCategories.map(c => c.value);

export const vanLogEntrySchema = z.object({
    category: z.enum(VAN_LOG_CATEGORY_VALUES, { error: "validation.chooseCategory" }),
    title: z.string().max(255, "validation.tooLong").optional().or(z.literal("")),
    amount: z.string()
        .optional()
        .refine(isDecimalTextOrEmpty, "validation.numberInvalid")
        .refine(val => {
            const amount = parseDecimalInput(val);
            return amount === null || amount > 0;
        }, "validation.amountPositive")
        .transform(parseDecimalInput),
    currency: z.string().max(3, "validation.currencyInvalid").optional().or(z.literal("")),
    pricePerLiter: z.string()
        .optional()
        .refine(isDecimalTextOrEmpty, "validation.numberInvalid")
        .transform(parseDecimalInput),
    odometerKm: z.string()
        .optional()
        .refine(val => !val || /^\d+$/.test(val.trim()), "validation.odometerWholeKm")
        .transform(val => (val && val.trim() ? Number(val.trim()) : null)),
    location: z.object({
        name: z.string().optional(),
        country: z.string().optional(),
        label: z.string().optional(),
        coordinates: z.object({
            lat: z.number(),
            lon: z.number(),
        }).optional(),
    }).optional(),
    notes: z.string().max(1000, "validation.tooLong").optional().or(z.literal("")),
    entryDate: z.string().min(1, "validation.dateRequired"),
}).refine((data) => data.amount !== null || VAN_LOG_FREE_CATEGORIES.includes(data.category), {
    message: "validation.amountRequired",
    path: ["amount"],
    // Also while another field is wrong: an empty expense says at once all it needs.
    when: () => true,
}).refine((data) => data.category === 'fuel' || data.pricePerLiter == null, {
    message: "validation.pricePerLiterFuelOnly",
    path: ["pricePerLiter"],
});

export const lifeDiaryEntrySchema = z.object({
    location: z.object({
        name: z.string().optional(),
        country: z.string().optional(),
        label: z.string().optional(),
        coordinates: z.object({
            lat: z.number(),
            lon: z.number(),
        }).optional(),
    }).optional(),
    entryDate: z.string().min(1, "validation.dateRequired"),
    bestMoment: z.string().max(500, "validation.tooLong").optional().or(z.literal("")),
    lessonLearned: z.string().max(500, "validation.tooLong").optional().or(z.literal("")),
    memories: z.string().max(3000, "validation.tooLong").optional().or(z.literal("")),
    peopleMet: z.string().max(500, "validation.tooLong").optional().or(z.literal("")),
    wouldReturn: z.boolean().nullable().optional(),
});

const SUPPLY_CATEGORY_VALUES = supplyCategories.map(c => c.value);
const SUPPLY_UNIT_VALUES = supplyUnits.map(u => u.value);
const SUPPLY_WHOLE_UNITS = supplyUnits.filter(u => !u.allowsDecimals).map(u => u.value);

export const supplyItemSchema = z.object({
    name: z.string().min(1, "validation.nameRequired").max(255, "validation.tooLong"),
    category: z.enum(SUPPLY_CATEGORY_VALUES, { error: "validation.chooseCategory" }),
    amount: z.string()
        .min(1, "validation.amountRequired")
        .refine(val => parseDecimalInput(val) > 0, "validation.amountPositive")
        .transform(parseDecimalInput),
    unit: z.enum(SUPPLY_UNIT_VALUES, { error: "validation.chooseUnit" }),
    notes: z.string().max(500, "validation.tooLong").optional().or(z.literal("")),
}).refine(data => !SUPPLY_WHOLE_UNITS.includes(data.unit) || Number.isInteger(data.amount), {
    message: "validation.unitNoDecimals",
    path: ["amount"],
});