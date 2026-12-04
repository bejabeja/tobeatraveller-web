import { assertNotBlockedWith } from '../utils/blockAccess.js';
import { attachAuthors } from '../utils/itineraryAuthors.js';

export class ItinerariesService {
    constructor(itinerariesRepository, userRepository, placesRepository, blocksRepository = null) {
        this.blocksRepository = blocksRepository;
        this.itinerariesRepository = itinerariesRepository;
        this.userRepository = userRepository;
        this.placesRepository = placesRepository;
    }

    async getFilteredItineraries(filters) {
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

        return {
            itineraries: itineraries.map(it => it.toSimpleDTO()),
            totalItems,
            totalPages,
            page: filters.page
        };
    }

    async getFeaturedItineraries() {
        const itineraries = await this.itinerariesRepository.findTopByLikes(3);
        await attachAuthors(this.userRepository, itineraries);
        return itineraries.map(it => it.toSimpleDTO());
    }

    async getStats() {
        return this.itinerariesRepository.getStats();
    }

    async getDestinations() {
        return this.itinerariesRepository.getDestinations();
    }

    async getPlacesInBounds(bounds) {
        return this.placesRepository.getPlacesInBounds(bounds);
    }

    async getFeed(userId, page = 1, limit = 20) {
        const offset = (page - 1) * limit;
        const [totalItems, itineraries] = await Promise.all([
            this.itinerariesRepository.getFeedCountByUserId(userId),
            this.itinerariesRepository.getFeedByUserId(userId, limit, offset),
        ]);

        return {
            itineraries: itineraries.map(it => it.toSimpleDTO()),
            totalPages: Math.ceil(totalItems / limit),
            currentPage: page,
            totalItems,
        };
    }

    async getItinerariesByUserId(userId, viewerId = null) {
        await assertNotBlockedWith(this.blocksRepository, viewerId, userId, "User not found");
        const itineraries = await this.itinerariesRepository.findPublicByUserId(userId);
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
