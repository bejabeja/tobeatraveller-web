import { ConflictError } from "../errors/ConflictError.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { storedPhotoUrl } from "../models/itinerary.js";
import { TooManyRequestsError } from "../errors/TooManyRequestsError.js";
import { ValidationError } from "../errors/ValidationError.js";
import { assertNotBlockedWith } from "../utils/blockAccess.js";
import { assertItineraryOwner, assertItineraryVisible } from "../utils/itineraryAccess.js";
import { AUDIT_EVENTS } from "../utils/auditEvents.js";
import { PLACE_TO_SLEEP_CATEGORY, dayDistanceSentence, dayPaths, estimatedRoadKm, roundedKm, withDaysInVisitingOrder } from "../utils/dayDrivingDistance.js";
import { logger } from "../utils/logger.js";
import { toCalendarDay, tripLengthInDays } from "../utils/date.js";
import { ITINERARY_SOURCES } from "../utils/itinerarySources.js";
import { PLACE_CATEGORIES, RETIRED_PLACE_CATEGORIES } from "../utils/schemasValidation.js";

// Each generation call costs real money (Groq). Not a real bill risk at
// current usage (well under a cent each), but with no other cap on this
// route a single compromised account could otherwise generate indefinitely;
// this is a generous ceiling no genuine trip-planning user would hit, even
// while iterating on a trip (regenerating with different dates/budget/pace).
const MONTHLY_AI_GENERATION_LIMIT = 50;

// Only a trip without dates says how long it lasts; a dated one's length
// comes from its dates, whatever else was sent.
const withTripLength = (data) => (data.startDate
    ? { ...data, totalDays: tripLengthInDays(data.startDate, data.endDate) }
    : { ...data, startDate: null, endDate: null });

// A public trip without places shows empty in Explore: it needs at least one, however it is saved.
const assertPublicTripHasPlaces = (isPublic, placeCount) => {
    if (isPublic && placeCount === 0) {
        throw new ValidationError("validation.tripWithoutPlaces", "isPublic");
    }
};

const FALLBACK_PLACE_CATEGORY = "other";
// A few at a time: one after another a week's route waited seconds more, all at once Geoapify can refuse them.
const PLACES_CHECKED_AT_ONCE = 4;
const LOOKUP_FAILED = Symbol('lookup failed');
// The local producers the model chooses from are looked for around the destination, where a route
// starts. Over a wider area the map takes too long to answer.
const LOCAL_PRODUCERS_RADIUS_KM = 30;

// The model sometimes answers with a category the app does not have (a "museum"), and the
// generated trip then failed to save on it.
// The AI is not offered the retired ones; one it still gives is taken as any other unknown.
const isCategoryForGeneratedPlace = (category) => PLACE_CATEGORIES.includes(category) && !RETIRED_PLACE_CATEGORIES.includes(category);

// The model copies a name from the list with another case, spacing or accent now and then:
// "Quesería Toriello" for the "Queseria Toriello" of the map.
const nameToMatch = (name) => (typeof name === 'string' ? name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase() : '');

const withKnownPlaceCategories = (itinerary) => {
    if (!Array.isArray(itinerary?.places)) return itinerary;
    return {
        ...itinerary,
        places: itinerary.places.map((place) => ({
            ...place,
            category: isCategoryForGeneratedPlace(place.category) ? place.category : FALLBACK_PLACE_CATEGORY,
        })),
    };
};

// The owner edits the original text: a translation only goes stale where that text changed.
const tripTextChanged = (itinerary, itineraryData) =>
    itineraryData.title !== itinerary.title
    || (itineraryData.description || null) !== (itinerary.description || null)
    || (itineraryData.location?.label || null) !== (itinerary.location?.label || null);

// A place can be stopped at twice (two nights at one campsite): its stops are compared all together,
// or one night's text would be taken for a change to the other's.
const stopTextsByPlace = (stops, nameOf) => {
    const textsByPlace = new Map();
    for (const stop of stops) {
        const texts = textsByPlace.get(stop.id) ?? [];
        texts.push(`${nameOf(stop) ?? ''}\u0000${stop.description ?? ''}`);
        textsByPlace.set(stop.id, texts);
    }
    for (const texts of textsByPlace.values()) texts.sort();
    return textsByPlace;
};

const placeIdsWithChangedText = (currentPlaces, incomingPlaces) => {
    const current = stopTextsByPlace(currentPlaces, (place) => place.name);
    const incoming = stopTextsByPlace(incomingPlaces, (placeData) => placeData.infoPlace?.name);
    return [...incoming.keys()].filter((placeId) =>
        current.has(placeId) && current.get(placeId).join('\u0001') !== incoming.get(placeId).join('\u0001'));
};

// Fits the DECIMAL(10,2) budget column.
const MAX_BUDGET_AMOUNT = 99999999;

// The model's guess at what the trip costs is only kept when it is a real amount the column can hold.
const withEstimatedBudget = (itinerary) => {
    if (itinerary?.estimatedBudget === undefined) return itinerary;
    const amount = Number(itinerary.estimatedBudget);
    const isUsable = Number.isFinite(amount) && amount > 0 && amount <= MAX_BUDGET_AMOUNT;
    return { ...itinerary, estimatedBudget: isUsable ? Math.round(amount) : null };
};

export class ItineraryService {
    constructor(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        auditLogService = null, referralService = null, badgeService = null, blocksRepository = null,
        geoapifyService = null, itineraryTranslationService = null
    ) {
        this.itinerariesRepository = itinerariesRepository;
        this.placesRepository = placesRepository;
        this.userRepository = userRepository;
        this.cloudinaryService = cloudinaryService;
        this.aiService = aiService;
        this.auditLogService = auditLogService;
        this.referralService = referralService;
        this.badgeService = badgeService;
        this.blocksRepository = blocksRepository;
        this.geoapifyService = geoapifyService;
        this.itineraryTranslationService = itineraryTranslationService;
    }

    // Fire-and-forget, same pattern as CommentsService -> NotificationsService:
    // a referral reward is a side effect that must never break itinerary
    // creation. Only fires on someone's very first itinerary (whichever way
    // it was created), which is the "did they actually engage" signal a
    // referral reward should be gated on, not just signing up.
    async _rewardIfFirstItinerary(userId, itineraryId) {
        if (!this.referralService) return;

        const total = await this.itinerariesRepository.getTotalByUserId(userId);
        if (total === 1) {
            this.referralService.rewardFirstItinerary(userId, itineraryId).catch(() => {});
        }
    }
    async getItineraryById(id, requestingUserId, language = null) {
        const itinerary = await this.itinerariesRepository.findById(id);
        assertItineraryVisible(itinerary, requestingUserId);
        await assertNotBlockedWith(this.blocksRepository, requestingUserId, itinerary.userId, "Itinerary not found");
        const places = await this.placesRepository.getPlacesByItineraryId(itinerary.id);
        for (const place of places) {
            itinerary.addPlace(place);
        }
        const images = await this.itinerariesRepository.getImagesByItineraryId(itinerary.id);
        for (const image of images) {
            itinerary.addImage(image);
        }
        await this.itineraryTranslationService?.translateItinerary(itinerary, language, requestingUserId);

        return itinerary.toDTO();
    }

    async createItinerary(data, file, images, userId) {
        let imageUrl = "";
        let imagePublicId = "";

        if (file) {
            const result = await this.cloudinaryService.uploadImageFromBuffer(file.buffer);
            imageUrl = result.secure_url;
            imagePublicId = result.public_id;
        }

        const itineraryData = {
            ...withTripLength(data),
            userId,
            photoUrl: imageUrl,
            photoPublicId: imagePublicId,
            isPublic: data.isPublic ?? true,
        };
        assertPublicTripHasPlaces(itineraryData.isPublic, itineraryData.places?.length ?? 0);

        const itinerary = await this.itinerariesRepository.create(itineraryData);
        if (!itinerary) {
            throw new ConflictError("It was not possible to create the itinerary");
        }

        // Each place's insert and link stay in order (the link needs the id the insert returns),
        // but the places do not depend on each other: one after another, a trip of 15 places
        // waited for 30 round trips to the database.
        const places = await Promise.all(itineraryData.places.map(async (placeData) => {
            const place = await this.placesRepository.insertPlace(placeData);
            await this.itinerariesRepository.linkPlace(itinerary.id, place.id, placeData.orderIndex, placeData.dayNumber ?? 1, placeData.description ?? null);
            return place;
        }));
        places.forEach(place => itinerary.addPlace(place));

        await this._addGalleryImages(itinerary, images ?? []);
        await this._rewardIfFirstItinerary(userId, itinerary.id);
        this.badgeService?.evaluateUserInBackground(userId);

        return itinerary.toDTO();
    }

    async _addGalleryImages(itinerary, files, startIndex = 0) {
        for (let i = 0; i < files.length; i++) {
            const result = await this.cloudinaryService.uploadImageFromBuffer(files[i].buffer);
            const image = await this.itinerariesRepository.linkImage(itinerary.id, result.secure_url, result.public_id, startIndex + i);
            itinerary.addImage(image);
        }
    }

    // A clone keeps the original trip's dates, and so doesn't stamp its
    // country in the passport; new dates make it the user's own trip.
    _keepsClonedDates(itinerary, itineraryData) {
        return Boolean(itinerary.clonedFromItineraryId)
            && toCalendarDay(itinerary.startDate) === toCalendarDay(itineraryData.startDate)
            && toCalendarDay(itinerary.endDate) === toCalendarDay(itineraryData.endDate);
    }

    // The clone gets its own copy of an uploaded cover: sharing the file made the clone's cover
    // disappear the day the original's owner deleted their trip. If the copy fails the clone
    // still works, with the original's URL.
    async _copyCover(source) {
        if (!source.photoPublicId) return { photoUrl: storedPhotoUrl(source.photoUrl), photoPublicId: null };
        try {
            const copy = await this.cloudinaryService.copyImage(source.photoUrl);
            return { photoUrl: copy.secure_url, photoPublicId: copy.public_id };
        } catch (error) {
            logger.warn('[itinerary] could not copy the cover for a clone', error);
            return { photoUrl: source.photoUrl, photoPublicId: null };
        }
    }

    // The copy was made before the clone was saved; if the clone is not, nothing else points at it.
    async _discardCover(cover) {
        if (cover.photoPublicId) await this._deleteStoredImage(cover.photoPublicId);
    }

    async cloneItinerary(sourceId, userId) {
        const source = await this.itinerariesRepository.findById(sourceId);
        assertItineraryVisible(source, userId);
        await assertNotBlockedWith(this.blocksRepository, userId, source.userId, "Itinerary not found");

        const places = await this.placesRepository.getPlacesByItineraryId(source.id);
        const cover = await this._copyCover(source);

        const itinerary = await this.itinerariesRepository.create({
            userId,
            title: source.title,
            description: source.description,
            location: source.location,
            startDate: source.startDate,
            endDate: source.endDate,
            totalDays: source.totalDays,
            numberOfPeople: source.numberOfPeople,
            category: source.category,
            budget: source.budget,
            currency: source.currency,
            photoUrl: cover.photoUrl,
            photoPublicId: cover.photoPublicId,
            isPublic: false,
            vehicleType: source.vehicleType,
            source: source.source,
            clonedFromItineraryId: source.id,
        }).catch(async (error) => {
            await this._discardCover(cover);
            throw error;
        });
        if (!itinerary) {
            await this._discardCover(cover);
            throw new ConflictError("It was not possible to clone the itinerary");
        }

        // Each place's insert+link pair must stay sequential (linkPlace needs the id
        // insertPlace returns), but different places don't depend on each other, so
        // run them concurrently instead of one full round trip at a time.
        const newPlaces = await Promise.all(places.map(async (place) => {
            const placeData = {
                infoPlace: { name: place.name, label: place.label, lat: place.latitude, lon: place.longitude },
                category: place.category,
                orderIndex: place.orderIndex,
                dayNumber: place.dayNumber,
                description: place.description,
            };
            const newPlace = await this.placesRepository.insertPlace(placeData);
            await this.itinerariesRepository.linkPlace(itinerary.id, newPlace.id, placeData.orderIndex, placeData.dayNumber, placeData.description);
            return newPlace;
        }));
        newPlaces.forEach(newPlace => itinerary.addPlace(newPlace));
        await this._rewardIfFirstItinerary(userId, itinerary.id);

        return itinerary.toDTO();
    }

    async deleteItinerary(id, userId) {
        const itinerary = await this.itinerariesRepository.findById(id);
        if (!itinerary) {
            throw new NotFoundError("Itinerary not found");
        }
        assertItineraryOwner(itinerary, userId);

        const galleryImages = await this.itinerariesRepository.getImagesByItineraryId(id);
        const publicIds = [itinerary.photoPublicId, ...galleryImages.map(image => image.photoPublicId)].filter(Boolean);

        // The row goes first and the files after, never fatally: the other way round, a
        // Cloudinary failure left a trip whose photos were already destroyed.
        await this.itinerariesRepository.delete(id);
        await Promise.all(publicIds.map(publicId => this._deleteStoredImage(publicId)));
    }

    async _deleteStoredImage(publicId) {
        try {
            await this.cloudinaryService.deleteImage(publicId);
        } catch (error) {
            logger.error('[itinerary] could not delete image', publicId, error);
        }
    }

    async updateItinerary(id, itineraryData, file, images, userId) {
        const itinerary = await this.itinerariesRepository.findById(id);
        if (!itinerary) {
            throw new NotFoundError("Itinerary not found");
        }
        assertItineraryOwner(itinerary, userId);
        itineraryData.isPublic ??= itinerary.isPublic;
        if (itinerary.moderationHiddenAt && itineraryData.isPublic) {
            throw new ConflictError("validation.tripHiddenByModeration", "isPublic");
        }
        if (!itineraryData.startDate && itinerary.source !== ITINERARY_SOURCES.EXPERIENCE) {
            throw new ValidationError("validation.dateRequired");
        }
        assertPublicTripHasPlaces(itineraryData.isPublic, itineraryData.places?.length ?? 0);
        Object.assign(itineraryData, withTripLength(itineraryData));
        itineraryData.clonedFromItineraryId = this._keepsClonedDates(itinerary, itineraryData) ? itinerary.clonedFromItineraryId : null;

        if (file) {
            if (itinerary.photoPublicId) {
                await this.cloudinaryService.deleteImage(itinerary.photoPublicId);
            }
            const result = await this.cloudinaryService.uploadImageFromBuffer(file.buffer);
            itineraryData.photoUrl = result.secure_url;
            itineraryData.photoPublicId = result.public_id;
        } else if (itineraryData.removePhoto) {
            itineraryData.photoUrl = '';
            itineraryData.photoPublicId = null;
        } else {
            itineraryData.photoUrl = storedPhotoUrl(itinerary.photoUrl);
            itineraryData.photoPublicId = itinerary.photoPublicId;
        }

        const currentPlaces = await this.placesRepository.getPlacesByItineraryId(itinerary.id);
        const currentPlaceIds = new Set(currentPlaces.map(p => p.id));

        const incomingPlaces = itineraryData.places || [];
        const incomingPlaceIds = new Set(incomingPlaces.map(p => p.id));
        const changedTextPlaceIds = placeIdsWithChangedText(currentPlaces, incomingPlaces);

        await Promise.all(currentPlaces
            .filter(place => !incomingPlaceIds.has(place.id))
            .map(place => this.itinerariesRepository.unlinkPlace(itinerary.id, place.id)));

        await Promise.all(incomingPlaces.map(async (placeData) => {
            if (currentPlaceIds.has(placeData.id)) {
                const place = await this.placesRepository.updatePlace(placeData, itinerary.id);
                if (place.id === placeData.id) {
                    await this.itinerariesRepository.updatePlaceOrder(itinerary.id, { ...placeData, description: placeData.description ?? null });
                } else {
                    await this.itinerariesRepository.unlinkPlace(itinerary.id, placeData.id);
                    await this.itinerariesRepository.linkPlace(itinerary.id, place.id, placeData.orderIndex, placeData.dayNumber ?? 1, placeData.description ?? null);
                }
            } else {
                const newPlace = await this.placesRepository.insertPlace(placeData);
                await this.itinerariesRepository.linkPlace(itinerary.id, newPlace.id, placeData.orderIndex, placeData.dayNumber ?? 1, placeData.description ?? null);
            }
        }));

        const currentImages = await this.itinerariesRepository.getImagesByItineraryId(itinerary.id);
        // A caller that doesn't send keepImageIds at all (e.g. EditExperience, which
        // never touches the gallery) means "leave the gallery as is", not "delete
        // everything" - only an explicit array (including an empty one) is a real diff.
        let nextOrderIndex = currentImages.reduce((max, image) => Math.max(max, image.orderIndex ?? 0), -1) + 1;

        if (itineraryData.keepImageIds !== undefined) {
            const keepImageIds = new Set(itineraryData.keepImageIds);
            const keptImages = [];

            for (const image of currentImages) {
                if (keepImageIds.has(image.id)) {
                    keptImages.push(image);
                } else {
                    if (image.photoPublicId) {
                        await this.cloudinaryService.deleteImage(image.photoPublicId);
                    }
                    await this.itinerariesRepository.unlinkImage(itinerary.id, image.id);
                }
            }

            nextOrderIndex = keptImages.reduce((max, image) => Math.max(max, image.orderIndex ?? 0), -1) + 1;
        }

        await this._addGalleryImages(itinerary, images ?? [], nextOrderIndex);

        await this.itinerariesRepository.update(id, itineraryData);
        // Only once the trip no longer points at it: a save that failed keeps its photo.
        if (!file && itineraryData.removePhoto && itinerary.photoPublicId) {
            await this._deleteStoredImage(itinerary.photoPublicId);
        }
        // A translation of what the owner has just changed would show the old text; the rest stays.
        await this._forgetStaleTranslations(itinerary, itineraryData, changedTextPlaceIds);
        // Making a trip public, or moving it to another country, can earn a badge.
        this.badgeService?.evaluateUserInBackground(userId);
    }

    // Only who can see the trip, from the notice shown once it is saved: the rest of it is left as it is.
    async setVisibility(id, isPublic, userId) {
        const itinerary = await this.itinerariesRepository.findById(id);
        if (!itinerary) {
            throw new NotFoundError("Itinerary not found");
        }
        assertItineraryOwner(itinerary, userId);
        if (itinerary.moderationHiddenAt && isPublic) {
            throw new ConflictError("validation.tripHiddenByModeration", "isPublic");
        }
        if (isPublic) {
            const places = await this.placesRepository.getPlacesByItineraryId(id);
            assertPublicTripHasPlaces(isPublic, places.length);
        }
        await this.itinerariesRepository.updateVisibility(id, isPublic);
        // Making a trip public can earn a badge.
        this.badgeService?.evaluateUserInBackground(userId);
    }

    async generateSmartItinerary(destination, totalDays, context = {}, actingUser = null) {
        if (actingUser && this.auditLogService) {
            const startOfMonth = new Date();
            startOfMonth.setDate(1);
            startOfMonth.setHours(0, 0, 0, 0);

            const { total } = await this.auditLogService.getFiltered({
                actorId: actingUser.id,
                action: AUDIT_EVENTS.AI_ITINERARY_GENERATED,
                dateFrom: startOfMonth.toISOString(),
                limit: 1,
            });
            if (total >= MONTHLY_AI_GENERATION_LIMIT) {
                throw new TooManyRequestsError(
                    `Monthly AI itinerary limit reached (${MONTHLY_AI_GENERATION_LIMIT}/month). It resets at the start of next month.`
                );
            }
        }

        const localProducers = await this._localProducersNear(context.destinationCoordinates);
        const rawText = await this.aiService.generateTextPrompt(destination, totalDays, localProducers.length > 0 ? { ...context, localProducers } : context)
        let itinerary;
        try {
            itinerary = JSON.parse(rawText)
        } catch {
            throw new Error(`AI returned invalid JSON for destination "${destination}"`)
        }

        if (actingUser) {
            this.auditLogService?.log({
                actorId: actingUser.id, actorUsername: actingUser.username,
                action: AUDIT_EVENTS.AI_ITINERARY_GENERATED,
                metadata: { destination, totalDays },
            });
        }

        const withPlacesWhereTheyAre = await this._withPlacesWhereTheyAre(withEstimatedBudget(withKnownPlaceCategories(itinerary)), localProducers);
        const inVisitingOrder = Array.isArray(withPlacesWhereTheyAre?.places)
            ? { ...withPlacesWhereTheyAre, places: withDaysInVisitingOrder(withPlacesWhereTheyAre.places) }
            : withPlacesWhereTheyAre;
        const withRealPlacesToSleep = await this._withRealPlacesToSleep(inVisitingOrder);
        return this._withNightsDescribedByDistance(withRealPlacesToSleep, context.language);
    }

    // The trip is already saved: a translation that could not be forgotten is logged, not answered as a failed save.
    async _forgetStaleTranslations(itinerary, itineraryData, changedTextPlaceIds) {
        if (!this.itineraryTranslationService) return;
        try {
            if (tripTextChanged(itinerary, itineraryData)) {
                await this.itineraryTranslationService.forgetTripTranslation(itinerary.id);
            }
            await this.itineraryTranslationService.forgetStopTranslations(itinerary.id, changedTextPlaceIds);
        } catch (error) {
            logger.warn(`Could not forget the translations of trip ${itinerary.id}: ${error.message}`);
        }
    }

    // Without the list the route is still planned, as the model alone would plan it.
    async _localProducersNear(destinationCoordinates) {
        if (!this.geoapifyService || !destinationCoordinates) return [];
        try {
            return await this.geoapifyService.findLocalProducersNear({ ...destinationCoordinates, radiusKm: LOCAL_PRODUCERS_RADIUS_KM });
        } catch (error) {
            logger.warn(`Could not look for local producers near the destination: ${error.message}`);
            return [];
        }
    }

    // The model puts real places a few km from where they are, and invents some. A local producer
    // it took from the list goes where the list says. Each other one is looked for on the
    // map by its name, near where the model put it, moved there when the map is sure, and left out
    // when the map does not find it, unless that would leave its day with nothing to visit.
    // Campsites are left to _withRealPlacesToSleep. A place the map cannot be asked about stays as
    // it came, and only that one: the others are still checked.
    async _withPlacesWhereTheyAre(itinerary, localProducers = []) {
        if (!this.geoapifyService || !Array.isArray(itinerary?.places)) return itinerary;

        const places = [...itinerary.places];
        const notOnTheMap = new Set();
        const daysWithAVisitOnTheMap = new Set();
        const producersByName = new Map(localProducers.map((producer) => [nameToMatch(producer.name), producer]));
        const toCheck = [];
        places.forEach((place, index) => {
            if (place.category === PLACE_TO_SLEEP_CATEGORY) return;
            const fromTheList = producersByName.get(nameToMatch(place.title));
            if (!fromTheList) {
                toCheck.push({ place, index });
                return;
            }
            places[index] = { ...place, latitude: fromTheList.lat, longitude: fromTheList.lon };
            daysWithAVisitOnTheMap.add(place.dayNumber);
        });
        for (let start = 0; start < toCheck.length; start += PLACES_CHECKED_AT_ONCE) {
            const batch = toCheck.slice(start, start + PLACES_CHECKED_AT_ONCE);
            const found = await Promise.all(batch.map(async ({ place }) => {
                try {
                    return await this.geoapifyService.findPlaceNear({ name: place.title, lat: place.latitude, lon: place.longitude });
                } catch (error) {
                    logger.warn(`Could not check where "${place.title}" is, keeping its coordinates: ${error.message}`);
                    return LOOKUP_FAILED;
                }
            }));
            batch.forEach(({ place, index }, position) => {
                if (found[position] === LOOKUP_FAILED) return;
                if (found[position]) {
                    places[index] = { ...place, latitude: found[position].lat, longitude: found[position].lon };
                    daysWithAVisitOnTheMap.add(place.dayNumber);
                } else {
                    notOnTheMap.add(index);
                }
            });
        }
        return {
            ...itinerary,
            places: places.filter((place, index) => !notOnTheMap.has(index) || !daysWithAVisitOnTheMap.has(place.dayNumber)),
        };
    }

    // What the model wrote about a night's stop was about its own campsite, which may not exist and
    // is swapped for a real one, and its km were guessed: each night says instead the km driven
    // that day, measured by road on the map, or estimated from the straight line if it cannot be.
    async _withNightsDescribedByDistance(itinerary, language) {
        if (!Array.isArray(itinerary?.places)) return itinerary;

        const paths = [...dayPaths(itinerary.places)];
        const kmByDay = new Map();
        for (let start = 0; start < paths.length; start += PLACES_CHECKED_AT_ONCE) {
            const batch = paths.slice(start, start + PLACES_CHECKED_AT_ONCE);
            await Promise.all(batch.map(async ([day, path]) => {
                let roadKm = null;
                try {
                    roadKm = await this.geoapifyService?.drivingKm(path.map(({ latitude, longitude }) => ({ lat: latitude, lon: longitude })));
                } catch (error) {
                    logger.warn(`Could not measure day ${day} by road, estimating it: ${error.message}`);
                }
                kmByDay.set(day, roundedKm(roadKm ?? estimatedRoadKm(path)));
            }));
        }

        const places = itinerary.places.map((place, index, all) => {
            const isLastOfItsDay = all[index + 1]?.dayNumber !== place.dayNumber;
            if (place.category !== PLACE_TO_SLEEP_CATEGORY || !isLastOfItsDay || !kmByDay.has(place.dayNumber)) return place;
            return { ...place, description: dayDistanceSentence(language, place.dayNumber, kmByDay.get(place.dayNumber)) };
        });
        return { ...itinerary, places };
    }

    // The model names campsites that do not exist ("Camping Gijón"): each day's last stop, where
    // the van sleeps, is swapped for the nearest real campsite or motorhome area on the map. If
    // the map cannot be asked, the route keeps the model's own and still comes back.
    async _withRealPlacesToSleep(itinerary) {
        if (!this.geoapifyService || !Array.isArray(itinerary?.places)) return itinerary;

        const places = [...itinerary.places];
        for (const [index, place] of places.entries()) {
            const isLastOfItsDay = places[index + 1]?.dayNumber !== place.dayNumber;
            if (place.category !== PLACE_TO_SLEEP_CATEGORY || !isLastOfItsDay) continue;

            const previous = places[index - 1];
            const dayLastStop = previous?.dayNumber === place.dayNumber ? previous : place;
            let campsite;
            try {
                campsite = await this.geoapifyService.findCampsiteNear({ lat: dayLastStop.latitude, lon: dayLastStop.longitude });
            } catch (error) {
                logger.warn(`Could not look for real campsites, keeping the AI ones: ${error.message}`);
                break;
            }
            if (campsite) {
                places[index] = { ...place, title: campsite.name, label: campsite.label, latitude: campsite.lat, longitude: campsite.lon };
            }
        }
        return { ...itinerary, places };
    }
}