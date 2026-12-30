import { z } from "zod";
import { VAN_LOG_CATEGORIES, VAN_LOG_FREE_CATEGORIES } from "../models/vanLogEntry.js";
import { SUPPLY_CATEGORIES, SUPPLY_UNITS, SUPPLY_WHOLE_UNITS } from "./supplyConstants.js";
import { IDEAL_FOR_STOPS, SEASON_MONTHS } from "./routeFilters.js";
import { MAINTENANCE_KINDS, MAINTENANCE_NOTICE_DAYS, VEHICLE_FUEL_TYPES, VEHICLE_TYPES } from "./vehicleConstants.js";
import { PACKING_CATEGORIES } from "./packingConstants.js";
import { WEB_PUSH_PLATFORM } from "./pushPlatforms.js";
import { ROLES } from "./roles.js";
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from "./languages.js";
import { VISITS_PER_DAY_BY_PACE } from "./aiGenerationPaces.js";
import { ISO_COUNTRY_CODES } from "./countryCodes.js";
import { EXPERIENCE_MAX_DAYS, ITINERARY_SOURCES } from "./itinerarySources.js";
import {
    REPORT_DECISIONS, REPORT_DETAILS_MAX_LENGTH, REPORT_ILLEGAL_DETAILS_MIN_LENGTH, REPORT_REASONS, REPORT_TARGET_TYPES,
} from "./contentReports.js";
import { FEEDBACK_KINDS, FEEDBACK_MESSAGE_MAX_LENGTH, FEEDBACK_MESSAGE_MIN_LENGTH, FEEDBACK_PAGE_MAX_LENGTH, FEEDBACK_STATUSES } from "./feedback.js";

// Messages a person can run into are the translation keys the apps share
// (`validation.*` in shared/src/locales), shown in their language; checks
// only another program can trip keep plain English. Fields without a message
// of their own get these instead of Zod's English defaults.
z.config({
    // Undefined leaves the issue to Zod's own message: only another program can trip those.
    customError: (issue) => {
        if (issue.code === "invalid_type" && issue.input == null) return "validation.required";
        if (issue.code === "too_small") return issue.minimum === 1 ? "validation.required" : "validation.tooShort";
        if (issue.code === "too_big") return "validation.tooLong";
        if (issue.code === "invalid_format" && issue.format === "email") return "validation.emailInvalid";
        if (issue.code === "invalid_type" || issue.code === "invalid_value") return "validation.invalid";
        return undefined;
    },
});

const PUSH_PLATFORMS = ["ios", "android"];
const PUSH_TOKEN_MAX_LENGTH = 255;
const WEB_PUSH_URL_MAX_LENGTH = 1000;
// The API calls the address a browser gives, so only those of the browser makers are taken:
// Chrome and Edge on Android, Firefox, Safari, and Edge on Windows.
const WEB_PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
// A 65-byte public key and a 16-byte secret, in base64url without padding.
const P256DH_LENGTH = 87;
const AUTH_LENGTH = 22;
const BASE64_URL = /^[A-Za-z0-9_-]+$/;

export const updateUserRoleSchema = z.object({
    role: z.enum([ROLES.USER, ROLES.ADMIN, ROLES.SUPERADMIN]),
});

// How long staff can gift premium for; left out, it doesn't expire.
const MANUAL_PREMIUM_MONTHS = [1, 3, 12];

export const updateUserTierSchema = z.object({
    tier: z.enum(['free', 'premium']),
    months: z.number().int().refine((months) => MANUAL_PREMIUM_MONTHS.includes(months), "Invalid premium duration").nullish(),
}).refine(({ tier, months }) => tier === 'premium' || months == null, "Only premium takes a duration");

export const createCheckoutSessionSchema = z.object({
    plan: z.enum(['monthly', 'annual']),
    startTrial: z.boolean().default(true),
});

export const updateUserSchema = z.object({
    username: z.string()
        .min(2, "validation.usernameMin")
        .max(50, "validation.usernameMax")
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
// Keep in sync with shared/src/utils/schemasValidation.js (api/ has no dependency on shared/).
const PASSWORD_MIN_LENGTH = 8;

// Where the sign-up came from (the utm_ parameters of the link). Anything that is not a short
// plain label is dropped instead of refusing the sign-up over a campaign tag.
const CAMPAIGN_PART_MAX_LENGTH = 100;
const campaignPart = z.string().trim().toLowerCase().max(CAMPAIGN_PART_MAX_LENGTH).regex(/^[\w .+-]+$/).optional().catch(undefined);

const usernameField = z.string()
    .min(2, "validation.usernameMin")
    .max(50, "validation.usernameMax")
    .regex(/^\S+$/, "validation.usernameNoSpaces");
const termsAcceptedField = z.literal(true, { error: "validation.termsRequired" });
const ageConfirmedField = z.literal(true, { error: "validation.ageRequired" });
const campaignField = z.object({ source: campaignPart, medium: campaignPart, campaign: campaignPart }).optional().catch(undefined);

export const signupSchema = z.object({
    // The web does not ask for one: without it, the account gets one its owner can change.
    username: usernameField.optional(),
    email: z
        .string()
        .email("validation.emailInvalid")
        .min(1, "validation.emailRequired"),
    password: z.string()
        .min(PASSWORD_MIN_LENGTH, "validation.passwordMin")
        .refine((password) => password.trim().length >= PASSWORD_MIN_LENGTH, "validation.passwordMin"),
    // The apps no longer ask for it (the password can be shown while typed); versions
    // already installed still send it, and then it must still match.
    confirmPassword: z.string().optional(),
    location: z.string().max(50, "validation.tooLong").optional().or(z.literal("")),
    termsAccepted: termsAcceptedField,
    ageConfirmed: ageConfirmedField,
    // A code is its owner's username (see ReferralService.codeFromUsername),
    // so it can be as long as one.
    referralCode: z.string().trim().max(50).optional().or(z.literal("")),
    // The app's language when signing up, for the welcome email and the
    // ones after it.
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
    campaign: campaignField,
}).refine((data) => {
    return data.confirmPassword === undefined || data.password === data.confirmPassword;
}, {
    message: "validation.passwordsMismatch",
    path: ["confirmPassword"],
});

// The rest of an account made with Google: the email comes from Google, and there is no password.
export const googleSignupSchema = z.object({
    termsAccepted: termsAcceptedField,
    ageConfirmed: ageConfirmedField,
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
    campaign: campaignField,
});

export const loginSchema = z.object({
    email: z.string().email("validation.emailInvalid").min(1, "validation.emailRequired"),
    password: z.string().min(1, "validation.passwordRequired"),
});

export const forgotPasswordSchema = z.object({
    email: z.string().email(),
});

export const changeUnverifiedEmailSchema = z.object({
    email: z.string().email("validation.emailInvalid"),
    currentPassword: z.string().min(1, "validation.currentPasswordRequired"),
});

export const verifyEmailSchema = z.object({
    token: z.string().min(64),
});

export const passwordResetLinkSchema = z.object({
    token: z.string().min(64),
});

export const resetPasswordSchema = passwordResetLinkSchema.extend({
    newPassword: z.string()
        .min(PASSWORD_MIN_LENGTH, "validation.passwordMin")
        .refine((password) => password.trim().length >= PASSWORD_MIN_LENGTH, "validation.passwordMin"),
});

// Keep in sync with shared/src/utils/constants/constants.js#itineraryCategories and
// #placeCategories (api/ has no dependency on shared/, so these are duplicated by
// necessity, not oversight).
const ITINERARY_CATEGORIES = [
    "adventure", "relax", "culture", "romantic", "family",
    "backpacking", "wellness", "gastronomic", "party", "sport", "other",
];
export const PLACE_CATEGORIES = [
    "transport", "flight", "accommodation", "activity", "local_tip",
    "nature", "beach", "city", "park", "monument", "camping", "island",
    "sport", "vineyard", "other",
];
// Still accepted on the places that have them, but no longer offered, nor asked of the AI, for a route in a van.
export const RETIRED_PLACE_CATEGORIES = ["flight", "vineyard"];

// Rejects what Postgres would refuse later as a 500: "2024-02-30" and "abc" are not dates,
// and a latitude of 1000 overflows its column.
const isRealDate = (value) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return false;
    return !/^\d{4}-\d{2}-\d{2}$/.test(value) || parsed.toISOString().slice(0, 10) === value;
};
const requiredDateSchema = z.string().min(1, "validation.dateRequired").refine(isRealDate, "validation.dateInvalid");

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
// Postgres returns DECIMAL coordinates as text, and so does this API: a trip sent back as it
// came carries them that way. Only text that is a number becomes one; "north" is still refused.
const numberFromText = (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : value);
const latitudeSchema = z.preprocess(numberFromText, z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE));
const longitudeSchema = z.preprocess(numberFromText, z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE));

// Fits the DECIMAL(10,2) columns that hold money and quantities.
const MAX_MONEY_AMOUNT = 99999999;
const MAX_SUPPLY_AMOUNT = 1000000;
const MIN_DECIMAL_STEP = 0.01;
const MAX_PRICE_PER_LITER = 1000;
// An INTEGER column; no van reads more than this.
const MAX_ODOMETER_KM = 9_999_999;
const CURRENCY_CODE_PATTERN = /^[A-Za-z]{3}$/;

const itineraryLocationSchema = z.object({
    name: z.string().min(1, "validation.destinationFromList"),
    label: z.string().nullable().optional(),
    lat: latitudeSchema,
    lon: longitudeSchema,
});

const itineraryPlaceSchema = z.object({
    id: z.guid().optional(),
    description: z.string().max(500, "validation.tooLong").nullable().optional(),
    category: z.enum(PLACE_CATEGORIES, { error: "validation.chooseCategory" }).nullable().optional().default("other"),
    orderIndex: z.number().int().nonnegative(),
    dayNumber: z.number().int().min(1).nullable().optional().transform((value) => value ?? 1),
    infoPlace: z.object({
        name: z.string().min(1, "validation.placeFromList"),
        label: z.string().nullable().optional(),
        lat: latitudeSchema,
        lon: longitudeSchema,
    }),
});

const itineraryBudgetSchema = z.union([z.number(), z.string()])
    .nullable()
    .optional()
    .transform((value) => {
        if (value === null || value === undefined || value === "") return null;
        const parsed = typeof value === "number" ? value : parseFloat(value);
        return Number.isNaN(parsed) ? null : parsed;
    })
    // Past the DECIMAL(10,2) column, Postgres refused it as a 500.
    .refine((budget) => budget === null || budget <= MAX_MONEY_AMOUNT, "validation.tooLong")
    .refine((budget) => budget === null || budget >= 0, "validation.amountNotNegative");

// Each place costs two queries; a trip with more is abuse, not a plan.
const MAX_ITINERARY_PLACES = 100;

// Left out or null, the trip or the van has none.
const vehicleTypeSchema = z.enum(VEHICLE_TYPES, { error: "validation.invalid" }).nullable().optional();

// Keep in sync with shared/src/utils/schemasValidation.js#TRIP_DESCRIPTION_MAX_LENGTH.
const TRIP_DESCRIPTION_MAX_LENGTH = 1000;

const itineraryDataFields = {
    title: z.string().min(2, "validation.titleRequired").max(255, "validation.tooLong"),
    description: z.string().max(TRIP_DESCRIPTION_MAX_LENGTH, "validation.tooLong").nullable().optional(),
    location: itineraryLocationSchema,
    startDate: requiredDateSchema.nullable().optional(),
    endDate: requiredDateSchema.nullable().optional(),
    // How long a trip without dates lasts; a dated one's comes from its dates.
    totalDays: z.number().int().min(1).max(EXPERIENCE_MAX_DAYS).optional(),
    numberOfPeople: z.number().int().positive("validation.travellersMin"),
    budget: itineraryBudgetSchema,
    currency: z.string().max(3, "validation.currencyInvalid").nullable().optional(),
    // Optional: nothing is picked for the person.
    category: z.enum(ITINERARY_CATEGORIES, { error: "validation.chooseCategory" }).nullable().optional(),
    isPublic: z.boolean().optional(),
    vehicleType: vehicleTypeSchema,
    places: z.array(itineraryPlaceSchema).max(MAX_ITINERARY_PLACES, "validation.tooLong").optional().default([]),
};

// Either both dates, the end not before the start, or none and how many days
// it lasts (only an experience may go without dates; the service checks
// that on update, where the source isn't sent).
const validateItineraryDates = (data, context) => {
    if (data.startDate && data.endDate) {
        if (data.endDate < data.startDate) context.addIssue({ code: "custom", message: "validation.endBeforeStart", path: ["endDate"] });
        return;
    }
    if (data.startDate || data.endDate || !data.totalDays) {
        context.addIssue({ code: "custom", message: "validation.dateRequired", path: [data.startDate ? "endDate" : "startDate"] });
    }
};

export const createItineraryDataSchema = z.object({
    ...itineraryDataFields,
    source: z.enum([ITINERARY_SOURCES.ITINERARY, ITINERARY_SOURCES.EXPERIENCE]).optional(),
})
    .superRefine(validateItineraryDates)
    .refine((data) => data.startDate || data.source === ITINERARY_SOURCES.EXPERIENCE, { message: "validation.dateRequired", path: ["startDate"] });

export const updateItineraryDataSchema = z.object({
    ...itineraryDataFields,
    keepImageIds: z.array(z.string()).optional(),
    removePhoto: z.boolean().optional(),
}).superRefine(validateItineraryDates);

export const itineraryVisibilitySchema = z.object({
    isPublic: z.boolean({ error: "validation.invalid" }),
});

// Keep in sync with shared/src/utils/schemasValidation.js's contactSchema and
// shared/src/utils/constants/constants.js#MAX_COMMENT_LENGTH (api/ has no dependency on
// shared/, so these limits are duplicated by necessity, not oversight).
const CONTACT_NAME_MAX_LENGTH = 100;
const CONTACT_SUBJECT_MAX_LENGTH = 150;
const CONTACT_MESSAGE_MAX_LENGTH = 1000;
const CONTACT_REASONS = ["bug", "idea", "feedback", "account", "payment", "other"];
const COMMENT_MAX_LENGTH = 500;

export const contactSchema = z.object({
    name: z.string().min(2, "validation.nameMin").max(CONTACT_NAME_MAX_LENGTH, "validation.tooLong"),
    email: z.string().email("validation.emailInvalid"),
    reason: z.enum(CONTACT_REASONS, { message: "validation.reasonRequired" }),
    subject: z.string().min(2, "validation.subjectMin").max(CONTACT_SUBJECT_MAX_LENGTH, "validation.tooLong"),
    message: z.string().min(10, "validation.messageMin").max(CONTACT_MESSAGE_MAX_LENGTH, "validation.tooLong"),
    // For the confirmation sent back: the form can be sent without an account.
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
});

// Keep in sync with shared/src/utils/schemasValidation.js's adminNoticeSchema.
const ADMIN_NOTICE_MAX_LENGTH = 500;

export const adminNoticeSchema = z.object({
    message: z.string().min(3, "validation.messageMin").max(ADMIN_NOTICE_MAX_LENGTH, "validation.tooLong"),
});

export const updateLanguageSchema = z.object({
    language: z.enum(SUPPORTED_LANGUAGES, { error: "validation.invalid" }),
});

export const commentSchema = z.object({
    text: z.string().min(1, "validation.commentEmpty").max(COMMENT_MAX_LENGTH, "validation.tooLong"),
});

export const reportSchema = z.object({
    targetType: z.enum(Object.values(REPORT_TARGET_TYPES), { error: "validation.reportTarget" }),
    targetId: z.guid("validation.reportTarget"),
    reason: z.enum(Object.values(REPORT_REASONS), { error: "validation.reportReason" }),
    details: z.string().trim().max(REPORT_DETAILS_MAX_LENGTH, "validation.tooLong").optional(),
}).refine(
    ({ reason, details }) => reason !== REPORT_REASONS.ILLEGAL || (details?.length ?? 0) >= REPORT_ILLEGAL_DETAILS_MIN_LENGTH,
    { message: "validation.reportIllegalNeedsDetails", path: ["details"] },
);

export const reportDecisionSchema = z.object({
    decision: z.enum(Object.values(REPORT_DECISIONS), { error: "validation.reportDecision" }),
    note: z.string().trim().max(REPORT_DETAILS_MAX_LENGTH, "validation.tooLong").optional(),
});

export const reportReinstatementSchema = z.object({
    note: z.string().trim().max(REPORT_DETAILS_MAX_LENGTH, "validation.tooLong").optional(),
});

export const feedbackSchema = z.object({
    kind: z.enum(Object.values(FEEDBACK_KINDS), { error: "validation.feedbackKind" }),
    message: z.string().trim()
        .min(FEEDBACK_MESSAGE_MIN_LENGTH, "validation.feedbackTooShort")
        .max(FEEDBACK_MESSAGE_MAX_LENGTH, "validation.tooLong"),
    // Where the person was is only a hint: a longer path is cut, never a reason to lose the message.
    page: z.string().trim().transform((page) => page.slice(0, FEEDBACK_PAGE_MAX_LENGTH) || undefined).optional(),
});

export const feedbackStatusSchema = z.object({
    status: z.enum(Object.values(FEEDBACK_STATUSES), { error: "Invalid status" }),
});

export const userIdParamSchema = z.guid("Invalid user id");
export const itineraryIdParamSchema = z.guid("Invalid itinerary id");

const ISO_COUNTRY_CODE_SET = new Set(ISO_COUNTRY_CODES);

export const declaredCountriesSchema = z.object({
    countries: z.array(
        z.string().transform(code => code.toUpperCase()).refine(code => ISO_COUNTRY_CODE_SET.has(code), "Unknown country")
    ).max(ISO_COUNTRY_CODES.length, "Too many countries"),
});

export const PASSPORT_PUBLIC_VIEW = 'public';
export const passportQuerySchema = z.object({
    view: z.literal(PASSPORT_PUBLIC_VIEW, { error: "Invalid passport view" }).optional(),
});

// Offline mobile clients generate the id of what they create, so replaying a
// create whose response was lost returns the existing row instead of a duplicate.
const clientGeneratedIdField = { id: z.guid("Invalid id").optional() };

const vanLogLocationSchema = z.object({
    name: z.string().max(255).nullable().optional(),
    country: z.string().max(255).nullable().optional(),
    label: z.string().max(500).nullable().optional(),
    lat: latitudeSchema.nullable().optional(),
    lon: longitudeSchema.nullable().optional(),
}).nullable().optional();

const vanLogEntryFields = z.object({
    category: z.enum(VAN_LOG_CATEGORIES, { error: "validation.chooseCategory" }),
    title: z.string().max(255, "validation.tooLong").nullable().optional(),
    amount: z.number().positive("validation.amountPositive").max(MAX_MONEY_AMOUNT, "validation.tooLong").nullable().optional(),
    currency: z.string().regex(CURRENCY_CODE_PATTERN, "validation.currencyInvalid").transform((code) => code.toUpperCase()).nullable().optional(),
    pricePerLiter: z.number().positive("validation.pricePositive").max(MAX_PRICE_PER_LITER, "validation.tooLong").nullable().optional(),
    odometerKm: z.number().int("validation.odometerWholeKm").nonnegative("validation.odometerNotNegative").max(MAX_ODOMETER_KM, "validation.tooLong").nullable().optional(),
    location: vanLogLocationSchema,
    notes: z.string().max(1000, "validation.tooLong").nullable().optional(),
    entryDate: requiredDateSchema,
    // The trip it's for, if any; null takes it off its trip.
    itineraryId: z.guid("validation.invalid").nullable().optional(),
});

const withRulesOfItsCategory = (schema) => schema.refine(
    (data) => data.category === 'fuel' || data.pricePerLiter == null,
    { message: "validation.pricePerLiterFuelOnly", path: ["pricePerLiter"] }
).refine(
    (data) => data.category === 'fuel' || data.odometerKm == null,
    { message: "validation.odometerFuelOnly", path: ["odometerKm"] }
).refine(
    (data) => data.amount != null || VAN_LOG_FREE_CATEGORIES.includes(data.category),
    { message: "validation.amountRequired", path: ["amount"] }
);

export const vanLogEntrySchema = withRulesOfItsCategory(vanLogEntryFields);

export const exchangeRatesQuerySchema = z.object({
    base: z.string().regex(CURRENCY_CODE_PATTERN, "validation.currencyInvalid").transform((code) => code.toUpperCase()),
});
export const createVanLogEntrySchema = withRulesOfItsCategory(vanLogEntryFields.extend(clientGeneratedIdField));

export const lifeDiaryEntrySchema = z.object({
    location: vanLogLocationSchema,
    entryDate: requiredDateSchema,
    bestMoment: z.string().max(500, "validation.tooLong").nullable().optional(),
    lessonLearned: z.string().max(500, "validation.tooLong").nullable().optional(),
    memories: z.string().max(3000, "validation.tooLong").nullable().optional(),
    peopleMet: z.string().max(500, "validation.tooLong").nullable().optional(),
    wouldReturn: z.boolean().nullable().optional(),
    keepImageIds: z.array(z.string()).optional(),
});

export const createLifeDiaryEntrySchema = lifeDiaryEntrySchema.extend(clientGeneratedIdField);

const supplyItemFields = z.object({
    name: z.string().min(1, "validation.nameRequired").max(255, "validation.tooLong"),
    category: z.enum(SUPPLY_CATEGORIES, { error: "validation.chooseCategory" }).optional().default('other'),
    amount: z.number().min(MIN_DECIMAL_STEP, "validation.amountPositive").max(MAX_SUPPLY_AMOUNT, "validation.tooLong"),
    unit: z.enum(SUPPLY_UNITS, { error: "validation.chooseUnit" }),
    notes: z.string().max(500, "validation.tooLong").nullable().optional(),
});

const withWholeUnitsAsIntegers = (schema) => schema.refine(
    data => !SUPPLY_WHOLE_UNITS.includes(data.unit) || Number.isInteger(data.amount),
    { message: "validation.unitNoDecimals", path: ["amount"] }
);

export const supplyItemSchema = withWholeUnitsAsIntegers(supplyItemFields);
export const createSupplyItemSchema = withWholeUnitsAsIntegers(supplyItemFields.extend(clientGeneratedIdField));

export const purchaseAmountSchema = z.object({
    purchasedAmount: z.number().min(MIN_DECIMAL_STEP, "validation.amountPositive").max(MAX_SUPPLY_AMOUNT, "validation.tooLong").optional(),
});

export const consumeAmountSchema = z.object({
    consumedAmount: z.number().min(MIN_DECIMAL_STEP, "validation.amountPositive").max(MAX_SUPPLY_AMOUNT, "validation.tooLong").optional(),
});

// How full the water tank, the gas bottle and the leisure battery are, in percent. null clears
// one; what is left out stays as it was, but something has to be said.
const LEVEL_MIN_PERCENT = 0;
const LEVEL_MAX_PERCENT = 100;
const levelPercent = z.number().int("validation.levelPercent")
    .min(LEVEL_MIN_PERCENT, "validation.levelPercent").max(LEVEL_MAX_PERCENT, "validation.levelPercent")
    .nullable().optional();
export const vanLevelsSchema = z.object({ water: levelPercent, gas: levelPercent, battery: levelPercent })
    .strict()
    .refine((levels) => Object.values(levels).some((level) => level !== undefined), "validation.levelsEmpty");

// The van and what it needs done. Text fields are short labels; km are whole numbers, as on the dashboard.
const VEHICLE_TEXT_MAX = 60;
const VEHICLE_YEAR_MIN = 1950;
const VEHICLE_YEAR_MAX = 2100;
const ODOMETER_MAX_KM = 2000000;
const MAINTENANCE_LABEL_MAX = 80;
const MAINTENANCE_NOTE_MAX = 500;
const MAINTENANCE_INTERVAL_MONTHS_MAX = 120;
const MAINTENANCE_INTERVAL_KM_MIN = 100;
const MAINTENANCE_INTERVAL_KM_MAX = 500000;
const vehicleText = z.string().trim().max(VEHICLE_TEXT_MAX, "validation.tooLong").transform((value) => value || null).nullable().optional();
const kilometres = z.number().int("validation.odometerWholeKm").min(0, "validation.odometerNotNegative").max(ODOMETER_MAX_KM, "validation.tooLong");
const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "validation.dateInvalid").refine(isRealDate, "validation.dateInvalid");

export const vehicleProfileSchema = z.object({
    name: vehicleText,
    make: vehicleText,
    model: vehicleText,
    year: z.number().int("validation.invalid").min(VEHICLE_YEAR_MIN, "validation.invalid").max(VEHICLE_YEAR_MAX, "validation.invalid").nullable().optional(),
    vehicleType: vehicleTypeSchema,
    fuelType: z.enum(VEHICLE_FUEL_TYPES, { error: "validation.invalid" }).nullable().optional(),
    odometerKm: kilometres.nullable().optional(),
}).strict();

// Due on a date, at some km, or both (whichever comes first); repeated every so many months or km.
export const maintenanceReminderSchema = z.object({
    kind: z.enum(MAINTENANCE_KINDS, { error: "validation.invalid" }),
    label: z.string().trim().max(MAINTENANCE_LABEL_MAX, "validation.tooLong").transform((value) => value || null).nullable().optional(),
    dueOn: calendarDay.nullable().optional(),
    dueKm: kilometres.nullable().optional(),
    intervalMonths: z.number().int("validation.invalid").min(1, "validation.invalid").max(MAINTENANCE_INTERVAL_MONTHS_MAX, "validation.invalid").nullable().optional(),
    intervalKm: z.number().int("validation.invalid").min(MAINTENANCE_INTERVAL_KM_MIN, "validation.invalid").max(MAINTENANCE_INTERVAL_KM_MAX, "validation.invalid").nullable().optional(),
    notifyDaysBefore: z.literal(MAINTENANCE_NOTICE_DAYS, { error: "validation.invalid" }).optional(),
    note: z.string().trim().max(MAINTENANCE_NOTE_MAX, "validation.tooLong").transform((value) => value || null).nullable().optional(),
}).strict().refine((reminder) => reminder.dueOn != null || reminder.dueKm != null, "validation.maintenanceDueRequired");

export const completeMaintenanceSchema = z.object({
    doneOn: calendarDay.optional(),
    doneKm: kilometres.optional(),
}).strict();

export const maintenanceReminderIdSchema = z.guid();

export const viewerDaySchema = calendarDay.optional();

// How many of one thing a list can ask for; more is a typo, not a plan.
const PACKING_ITEM_MAX_QUANTITY = 99;
// Far above any real list, and well under what an INTEGER column holds.
const PACKING_ITEM_MAX_POSITION = 100000;

export const packingItemSchema = z.object({
    category: z.enum(PACKING_CATEGORIES, { error: "validation.chooseCategory" }),
    name: z.string().trim().min(1, "validation.nameRequired").max(255, "validation.tooLong"),
    quantity: z.number().int().min(1, "validation.amountPositive").max(PACKING_ITEM_MAX_QUANTITY, "validation.tooLong").nullable().optional(),
    checked: z.boolean().optional(),
    position: z.number().int().min(1).max(PACKING_ITEM_MAX_POSITION).optional(),
});

export const createPackingItemSchema = packingItemSchema.extend(clientGeneratedIdField);

const GENERATE_MAX_DAYS = 90;
const GENERATE_DESTINATION_MAX_LENGTH = 100;
const GENERATE_INTENTION_MAX_LENGTH = 500;
const GENERATE_MAX_KEPT_PLACES = 100;
const GENERATE_PLACE_NAME_MAX_LENGTH = 200;
const GENERATE_SHORT_FIELD_MAX_LENGTH = 50;
const GENERATE_MAX_TRAVELLERS = 100;
const GENERATE_PACES = Object.keys(VISITS_PER_DAY_BY_PACE);

// What goes into the AI prompt: bounded, so it cannot be made to ask for a negative or huge
// number of tokens, nor carry pages of text into the prompt.
// The web forms keep the number of travellers as text ("1") and send an empty string for what
// was not filled in; the apps send numbers and null.
const optionalWholeNumber = (min, max) => z.preprocess(
    (value) => (value === "" || value == null ? null : Number(value)),
    z.number().int().min(min).max(max).nullable().optional(),
);

export const generateSmartItinerarySchema = z.object({
    destination: z.string().trim().min(1, "validation.destinationFromList").max(GENERATE_DESTINATION_MAX_LENGTH, "validation.tooLong"),
    days: z.number().int().min(1).max(GENERATE_MAX_DAYS),
    category: z.string().max(GENERATE_SHORT_FIELD_MAX_LENGTH).nullable().optional(),
    numberOfTravellers: optionalWholeNumber(1, GENERATE_MAX_TRAVELLERS),
    budget: z.union([z.number(), z.string().max(GENERATE_SHORT_FIELD_MAX_LENGTH)]).nullable().optional(),
    currency: z.preprocess((value) => (value === "" ? null : value), z.string().regex(CURRENCY_CODE_PATTERN, "validation.currencyInvalid").nullable().optional()),
    intention: z.string().max(GENERATE_INTENTION_MAX_LENGTH, "validation.tooLong").nullable().optional(),
    language: z.string().max(GENERATE_SHORT_FIELD_MAX_LENGTH).nullable().optional(),
    pace: z.enum(GENERATE_PACES).nullable().optional(),
    destinationCoordinates: z.object({
        lat: latitudeSchema,
        lon: longitudeSchema,
    }).nullable().optional(),
    keepPlaces: z.array(z.object({
        // The names go into the AI prompt one per line: a line break inside one would break that list.
        name: z.string().trim().min(1).max(GENERATE_PLACE_NAME_MAX_LENGTH, "validation.tooLong")
            .transform((name) => name.replace(/\s+/g, " ")),
        dayNumber: z.number().int().min(1).max(GENERATE_MAX_DAYS),
    })).max(GENERATE_MAX_KEPT_PLACES).optional(),
});

const FILTER_TEXT_MAX_LENGTH = 200;
const FILTER_SHORT_MAX_LENGTH = 50;
const COUNTRY_CODE_FILTER_PATTERN = /^[A-Z]{2}$/;
const TRAVELERS_COUNT_FILTERS = ["solo", "couple", "group", "large"];
const SORT_OPTIONS = ["liked", "commented", "cheapest", "recent", "official", "featured"];

// An empty box in the filter form arrives as "": it means "no filter", not zero or an invalid date.
const optionalQueryValue = (schema) => z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

// What GET /itineraries accepts. Only these keys reach the query, and each is the type the
// query needs: an array (?category[]=a), a NaN or an impossible date used to reach Postgres
// and answer 500.
export const itineraryFiltersQuerySchema = z.object({
    category: z.string().max(FILTER_SHORT_MAX_LENGTH).default("all"),
    destination: z.string().max(FILTER_TEXT_MAX_LENGTH).default(""),
    search: optionalQueryValue(z.string().max(FILTER_TEXT_MAX_LENGTH)),
    query: optionalQueryValue(z.string().max(FILTER_TEXT_MAX_LENGTH)),
    country: optionalQueryValue(z.string().regex(COUNTRY_CODE_FILTER_PATTERN).catch(undefined)),
    currency: optionalQueryValue(z.string().max(FILTER_SHORT_MAX_LENGTH)),
    sortBy: z.enum(SORT_OPTIONS).catch("recent"),
    withVehicle: z.string().optional().transform((value) => value === "true"),
    vehicleType: optionalQueryValue(z.enum(VEHICLE_TYPES).catch(undefined)),
    travelersCount: optionalQueryValue(z.enum(TRAVELERS_COUNT_FILTERS)),
    season: optionalQueryValue(z.enum(Object.keys(SEASON_MONTHS)).catch(undefined)),
    idealFor: optionalQueryValue(z.enum(Object.keys(IDEAL_FOR_STOPS)).catch(undefined)),
    budgetMin: optionalQueryValue(z.coerce.number().finite()),
    budgetMax: optionalQueryValue(z.coerce.number().finite()),
    durationMin: optionalQueryValue(z.coerce.number().int().finite()),
    durationMax: optionalQueryValue(z.coerce.number().int().finite()),
    startDateMin: optionalQueryValue(z.string().refine(isRealDate, "validation.dateInvalid").transform((value) => new Date(value))),
    startDateMax: optionalQueryValue(z.string().refine(isRealDate, "validation.dateInvalid").transform((value) => new Date(value))),
});

export const confirmPasswordSchema = z.object({
    currentPassword: z.string().min(1, "validation.currentPasswordRequired"),
});

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "validation.currentPasswordRequired"),
    newPassword: z.string()
        .min(PASSWORD_MIN_LENGTH, "validation.passwordMin")
        .refine((password) => password.trim().length >= PASSWORD_MIN_LENGTH, "validation.passwordMin"),
}).refine((data) => data.currentPassword !== data.newPassword, {
    message: "validation.passwordSameAsCurrent",
    path: ["newPassword"],
});

export const updateNotificationPreferencesSchema = z.object({
    notifyOnComment: z.boolean().optional(),
    notifyOnLike: z.boolean().optional(),
    notifyOnFollow: z.boolean().optional(),
    notifyOnFriendStamps: z.boolean().optional(),
    notifyOnTripReminders: z.boolean().optional(),
    notifyOnMaintenance: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: "At least one preference must be provided",
});

const isWebPushUrl = (value) => {
    if (!URL.canParse(value)) return false;
    const { protocol, port, hostname } = new URL(value);
    return protocol === "https:" && port === "" && WEB_PUSH_HOSTS.test(hostname);
};

const pushLocaleSchema = z.enum(SUPPORTED_LANGUAGES).default(DEFAULT_LANGUAGE);

export const registerPushTokenSchema = z.discriminatedUnion("platform", [
    z.object({
        token: z.string().max(PUSH_TOKEN_MAX_LENGTH).regex(/^Expo(nent)?PushToken\[.+\]$/, "Invalid push token"),
        platform: z.enum(PUSH_PLATFORMS),
        locale: pushLocaleSchema,
    }),
    z.object({
        token: z.string().max(WEB_PUSH_URL_MAX_LENGTH).refine(isWebPushUrl, "Invalid push address"),
        platform: z.literal(WEB_PUSH_PLATFORM),
        locale: pushLocaleSchema,
        keys: z.object({
            p256dh: z.string().length(P256DH_LENGTH).regex(BASE64_URL),
            auth: z.string().length(AUTH_LENGTH).regex(BASE64_URL),
        }),
    }),
]);

export const unregisterPushTokenSchema = z.object({
    token: z.string().min(1, "Push token is required").max(WEB_PUSH_URL_MAX_LENGTH),
});

// Matches packing_lists.name VARCHAR(60).
const PACKING_LIST_NAME_MAX_LENGTH = 60;
// The longest template has under a hundred things; this only stops abuse.
const PACKING_LIST_MAX_TEMPLATE_ITEMS = 200;

export const packingListSchema = z.object({
    name: z.string().trim().min(1, "validation.nameRequired").max(PACKING_LIST_NAME_MAX_LENGTH, "validation.tooLong"),
});

// The trip a list is for; null takes it off the trip.
const packingListItineraryField = z.guid("validation.invalid").nullable().optional();

export const updatePackingListSchema = packingListSchema.partial().extend({
    itineraryId: packingListItineraryField,
}).refine((data) => data.name !== undefined || data.itineraryId !== undefined, "Nothing to update");

export const createPackingListSchema = packingListSchema.extend({
    itineraryId: packingListItineraryField,
    items: z.array(z.object({
        category: z.enum(PACKING_CATEGORIES, { error: "validation.chooseCategory" }),
        name: z.string().trim().min(1).max(255),
        checked: z.boolean().optional(),
    })).max(PACKING_LIST_MAX_TEMPLATE_ITEMS, "Too many items").default([]),
});
