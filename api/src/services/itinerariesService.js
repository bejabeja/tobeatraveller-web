import { assertNotBlockedWith } from '../utils/blockAccess.js';
import { attachAuthors } from '../utils/itineraryAuthors.js';

export class ItinerariesService {
    constructor(itinerariesRepository, userRepository, placesRepository, blocksRepository = null, itineraryTranslationService = null) {
        this.blocksRepository = blocksRepository;
        this.itineraryTranslationService = itineraryTranslationService;
        this.itinerariesRepository = itinerariesRepository;
        this.userRepository = userRepository;
        this.placesRepository = placesRepository;
    }

    async getFilteredItineraries(filters, language = null) {
        const [totalItems, itineraries] = await Promise.all([
            this.itinerariesRepository.countByFilters(filters),
            this.itinerariesRepository.findByFilters(filters)
        ]);

        const page = filters.page || 1;
        const totalPages = Math.ceil(totalItems / filters.limit);

        if (!itineraries.length) {
            return { itineraries: [], totalPages, totalItems, page };
        }

        await attachAuthors(this.userRepository, itineraries);
        await this.itineraryTranslationService?.translateItineraries(itineraries, language, filters.viewerId);

        return {
            itineraries: itineraries.map(it => it.toSimpleDTO()),
            totalItems,
            totalPages,
            page: filters.page
        };
    }

    async getFeaturedItineraries(language = null) {
        const itineraries = await this.itinerariesRepository.findFeatured(3);
        await attachAuthors(this.userRepository, itineraries);
        await this.itineraryTranslationService?.translateItineraries(itineraries, language);
        return itineraries.map(it => it.toSimpleDTO());
    }

    async getStats() {
        return this.itinerariesRepository.getStats();
    }

    async getDestinations() {
        return this.itinerariesRepository.getDestinations();
    }

    async getCountries() {
        return this.itinerariesRepository.getCountries();
    }

    async getPlacesInBounds(bounds) {
        return this.placesRepository.getPlacesInBounds(bounds);
    }

    async getFeed(userId, page = 1, language = null, limit = 20) {
        const offset = (page - 1) * limit;
        const [totalItems, itineraries] = await Promise.all([
            this.itinerariesRepository.getFeedCountByUserId(userId),
            this.itinerariesRepository.getFeedByUserId(userId, limit, offset),
        ]);
        await this.itineraryTranslationService?.translateItineraries(itineraries, language, userId);

        return {
            itineraries: itineraries.map(it => it.toSimpleDTO()),
            totalPages: Math.ceil(totalItems / limit),
            currentPage: page,
            totalItems,
        };
    }

    async getItinerariesByUserId(userId, viewerId = null, language = null) {
        await assertNotBlockedWith(this.blocksRepository, viewerId, userId, "User not found");
        const itineraries = await this.itinerariesRepository.findPublicByUserId(userId);
        await this.itineraryTranslationService?.translateItineraries(itineraries, language, viewerId);
        return this._enrichItineraries(itineraries);
    }

    async getAllItinerariesByUserId(userId) {
        const itineraries = await this.itinerariesRepository.findByUserId(userId);
        return this._enrichItineraries(itineraries);
    }

    async _enrichItineraries(itineraries) {
        if (!itineraries.length) return [];
        return Promise.all(itineraries.map(async (itinerary) => {
            const places = await this.placesRepository.getPlacesByItineraryId(itinerary.id);
            for (const place of places) itinerary.addPlace(place);
            return itinerary.toDTO();
        }));
    }
}
