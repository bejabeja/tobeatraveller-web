import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FavoritesService } from '../../services/favoritesService.js';

describe('FavoritesService.addFavorite()', () => {
    let favoritesRepository;
    let itineraryRepository;
    let service;

    beforeEach(() => {
        favoritesRepository = { addFavorite: vi.fn() };
        itineraryRepository = { findById: vi.fn() };
        service = new FavoritesService(favoritesRepository, {}, itineraryRepository);
    });

    it('saves a public trip', async () => {
        itineraryRepository.findById.mockResolvedValue({ id: 'trip-1', isPublic: true, userId: 'user-2' });

        await service.addFavorite('trip-1', 'user-1');

        expect(favoritesRepository.addFavorite).toHaveBeenCalledWith('trip-1', 'user-1');
    });

    // Regression: saving someone else's private trip was accepted, and then showed its
    // title and photo in the saved list.
    it('answers not found for a private trip of someone else', async () => {
        itineraryRepository.findById.mockResolvedValue({ id: 'trip-1', isPublic: false, userId: 'user-2' });

        await expect(service.addFavorite('trip-1', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
        expect(favoritesRepository.addFavorite).not.toHaveBeenCalled();
    });

    // Regression: a trip that does not exist reached the insert and answered 500 from the foreign key.
    it('answers not found for a trip that does not exist', async () => {
        itineraryRepository.findById.mockResolvedValue(null);

        await expect(service.addFavorite('missing', 'user-1')).rejects.toMatchObject({ statusCode: 404 });
    });
});
