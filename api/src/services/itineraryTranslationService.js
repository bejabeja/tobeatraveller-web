import { logger } from '../utils/logger.js';

// Asked in a language a trip has no translation in, it is shown in English if it has one, or as written.
const FALLBACK_TRANSLATION_LANGUAGE = 'en';
// Who reads Catalan reads Spanish too.
const CLOSEST_LANGUAGE = { ca: 'es' };

const languagesInOrder = (language) => [...new Set([language, CLOSEST_LANGUAGE[language], FALLBACK_TRANSLATION_LANGUAGE])].filter(Boolean);

// One language for the whole trip, the first one it has: never a stop in one language and the next in another.
const firstLanguageIn = (translations, languages) =>
    languages.find((language) => translations.some((translation) => translation.language === language));

// The owner always gets the trip as they wrote it: the edit page would otherwise save the
// translation over the original.
const isOwnTrip = (itinerary, viewerId) => Boolean(viewerId) && itinerary.userId === viewerId;

// A trip can stop twice at the same place (two nights at one campsite): the day and the order tell them apart.
const stopKey = ({ placeId, dayNumber, orderIndex }) => `${placeId}:${dayNumber}:${orderIndex}`;

const applyTripTranslation = (itinerary, translation) => {
    if (!translation) return;
    itinerary.title = translation.title;
    itinerary.description = translation.description ?? itinerary.description;
    itinerary.location = {
        ...itinerary.location,
        name: translation.locationName ?? itinerary.location.name,
        label: translation.locationLabel ?? itinerary.location.label,
    };
};

export class ItineraryTranslationService {
    constructor(itineraryTranslationRepository) {
        this.itineraryTranslationRepository = itineraryTranslationRepository;
    }

    // A translation is a nicety: when it cannot be read (the tables not migrated yet, the database
    // busy), the trips go out as they were written instead of failing the whole page.
    async translateItineraries(itineraries, language, viewerId = null) {
        try {
            return await this._translateItineraries(itineraries, language, viewerId);
        } catch (error) {
            logger.warn(`Could not translate trips, showing them as written: ${error.message}`);
            return itineraries;
        }
    }

    async translateItinerary(itinerary, language, viewerId = null) {
        try {
            return await this._translateItinerary(itinerary, language, viewerId);
        } catch (error) {
            logger.warn(`Could not translate trip ${itinerary.id}, showing it as written: ${error.message}`);
            return itinerary;
        }
    }

    async forgetTripTranslation(itineraryId) {
        await this.itineraryTranslationRepository.deleteByItineraryId(itineraryId);
    }

    async forgetStopTranslations(itineraryId, placeIds) {
        if (!placeIds.length) return;
        await this.itineraryTranslationRepository.deleteStopsByPlaceIds(itineraryId, placeIds);
    }

    async _translateItineraries(itineraries, language, viewerId) {
        const othersTrips = itineraries.filter((itinerary) => !isOwnTrip(itinerary, viewerId));
        if (!language || !othersTrips.length) return itineraries;

        const languages = languagesInOrder(language);
        const translations = await this.itineraryTranslationRepository.findByItineraryIds(
            othersTrips.map((itinerary) => itinerary.id), languages
        );
        for (const itinerary of othersTrips) {
            const ownTranslations = translations.filter((translation) => translation.itineraryId === itinerary.id);
            const chosenLanguage = firstLanguageIn(ownTranslations, languages);
            const translation = ownTranslations.find((candidate) => candidate.language === chosenLanguage);
            applyTripTranslation(itinerary, translation);
        }
        return itineraries;
    }

    async _translateItinerary(itinerary, language, viewerId) {
        if (!language || isOwnTrip(itinerary, viewerId)) return itinerary;

        const languages = languagesInOrder(language);
        const [tripTranslations, placeTranslations] = await Promise.all([
            this.itineraryTranslationRepository.findByItineraryIds([itinerary.id], languages),
            this.itineraryTranslationRepository.findPlacesByItineraryId(itinerary.id, languages),
        ]);
        const chosenLanguage = firstLanguageIn([...tripTranslations, ...placeTranslations], languages);
        if (!chosenLanguage) return itinerary;

        applyTripTranslation(itinerary, tripTranslations.find((translation) => translation.language === chosenLanguage));
        const translationByStop = new Map(placeTranslations
            .filter((translation) => translation.language === chosenLanguage)
            .map((translation) => [stopKey(translation), translation]));
        for (const place of itinerary.places) {
            const translation = translationByStop.get(stopKey({ placeId: place.id, dayNumber: place.dayNumber, orderIndex: place.orderIndex }));
            if (!translation) continue;
            place.name = translation.title ?? place.name;
            place.description = translation.description ?? place.description;
        }
        return itinerary;
    }
}
