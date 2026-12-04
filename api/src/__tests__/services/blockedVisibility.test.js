import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadgeService } from '../../services/badgeService.js';
import { FavoritesService } from '../../services/favoritesService.js';
import { ItinerariesService } from '../../services/itinerariesService.js';
import { ItineraryService } from '../../services/itineraryService.js';
import { LikesService } from '../../services/likesService.js';

const OWNER = 'owner-1';
const VIEWER = 'viewer-1';
const publicTrip = { id: 'trip-1', userId: OWNER, isPublic: true, addPlace: vi.fn(), addImage: vi.fn(), toDTO: vi.fn(() => ({})) };

describe('what a blocked person can see of the other one', () => {
    let blocksRepository;

    beforeEach(() => {
        blocksRepository = { isBlockedEitherWay: vi.fn().mockResolvedValue(true) };
    });

    // Regression: blocking only hid comments and the lists; the trip itself stayed open by link.
    it('does not open the trip of someone who blocked you, or whom you blocked', async () => {
        const itinerariesRepository = { findById: vi.fn().mockResolvedValue(publicTrip), getImagesByItineraryId: vi.fn().mockResolvedValue([]) };
        const placesRepository = { getPlacesByItineraryId: vi.fn().mockResolvedValue([]) };
        const service = new ItineraryService(itinerariesRepository, placesRepository, null, null, null, null, null, null, blocksRepository);

        await expect(service.getItineraryById('trip-1', VIEWER)).rejects.toMatchObject({ statusCode: 404 });
        expect(placesRepository.getPlacesByItineraryId).not.toHaveBeenCalled();
    });

    it('does not let a blocked person copy the trip', async () => {
        const itinerariesRepository = { findById: vi.fn().mockResolvedValue(publicTrip), create: vi.fn() };
        const service = new ItineraryService(itinerariesRepository, {}, null, null, null, null, null, null, blocksRepository);

        await expect(service.cloneItinerary('trip-1', VIEWER)).rejects.toMatchObject({ statusCode: 404 });
        expect(itinerariesRepository.create).not.toHaveBeenCalled();
    });

    it('does not list the trips of a profile to a blocked person', async () => {
        const itinerariesRepository = { findPublicByUserId: vi.fn().mockResolvedValue([]) };
        const service = new ItinerariesService(itinerariesRepository, {}, {}, blocksRepository);

        await expect(service.getItinerariesByUserId(OWNER, VIEWER)).rejects.toMatchObject({ statusCode: 404 });
        expect(itinerariesRepository.findPublicByUserId).not.toHaveBeenCalled();
    });

    it('still lists the trips of a profile to a visitor who is not signed in', async () => {
        const itinerariesRepository = { findPublicByUserId: vi.fn().mockResolvedValue([]) };
        const service = new ItinerariesService(itinerariesRepository, {}, {}, blocksRepository);

        await expect(service.getItinerariesByUserId(OWNER)).resolves.toEqual([]);
    });

    it('does not show the passport of someone who blocked you, or whom you blocked', async () => {
        const badgeRepository = { findEarnedByUserId: vi.fn(), getMetrics: vi.fn() };
        const userRepository = { getUserById: vi.fn().mockResolvedValue({ id: OWNER, username: 'o' }) };
        const service = new BadgeService(badgeRepository, null, userRepository, blocksRepository);

        await expect(service.getPassport(OWNER, VIEWER)).rejects.toMatchObject({ statusCode: 404 });
        expect(badgeRepository.getMetrics).not.toHaveBeenCalled();
    });

    it('does not let a blocked person like or save the trip', async () => {
        const itineraryRepository = { findById: vi.fn().mockResolvedValue(publicTrip) };
        const likesRepository = { isLiked: vi.fn(), addLike: vi.fn() };
        const favoritesRepository = { addFavorite: vi.fn() };

        await expect(new LikesService(likesRepository, null, itineraryRepository, blocksRepository).toggleLike('trip-1', VIEWER))
            .rejects.toMatchObject({ statusCode: 404 });
        await expect(new FavoritesService(favoritesRepository, {}, itineraryRepository, blocksRepository).addFavorite('trip-1', VIEWER))
            .rejects.toMatchObject({ statusCode: 404 });
        expect(likesRepository.addLike).not.toHaveBeenCalled();
        expect(favoritesRepository.addFavorite).not.toHaveBeenCalled();
    });
});
