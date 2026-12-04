import { assertNotBlockedWith } from '../utils/blockAccess.js';
import { assertItineraryVisible } from '../utils/itineraryAccess.js';
import { attachAuthors } from '../utils/itineraryAuthors.js';

export class FavoritesService {
    constructor(favoritesRepository, userRepository, itineraryRepository, blocksRepository = null) {
        this.blocksRepository = blocksRepository;
        this.itineraryRepository = itineraryRepository;
        this.favoritesRepository = favoritesRepository;
        this.userRepository = userRepository;
    }

    async addFavorite(itineraryId, userId) {
        const itinerary = await this.itineraryRepository.findById(itineraryId);
        assertItineraryVisible(itinerary, userId);
        await assertNotBlockedWith(this.blocksRepository, userId, itinerary.userId, "Itinerary not found");
        return this.favoritesRepository.addFavorite(itineraryId, userId);
    }

    async removeFavorite(itineraryId, userId) {
        return this.favoritesRepository.removeFavorite(itineraryId, userId);
    }

    async isFavorite(itineraryId, userId) {
        return this.favoritesRepository.isFavorite(itineraryId, userId);
    }

    async getUserFavorites(userId) {
        const itineraries = await this.favoritesRepository.getUserFavorites(userId);
        await attachAuthors(this.userRepository, itineraries);
        return itineraries.map(itinerary => itinerary.toSimpleDTO());
    }
}