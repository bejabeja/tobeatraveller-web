import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../../errors/ConflictError.js';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ValidationError } from '../../errors/ValidationError.js';
import { ItineraryService } from '../../services/itineraryService.js';
import { buildItineraryServiceWithMocks, makeItinerary } from './itineraryServiceTestSetup.js';

// The trip saved as private shows a "Publish" button: one tap makes it public, without the whole
// form again, as a change of the whole trip would ask for.
describe('ItineraryService.setVisibility()', () => {
  let service;
  let itinerariesRepository;
  let placesRepository;
  let userRepository;
  let cloudinaryService;
  let aiService;
  let badgeService;

  beforeEach(() => {
    ({ service, itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService } = buildItineraryServiceWithMocks());
    itinerariesRepository.updateVisibility = vi.fn();
    badgeService = { evaluateUserInBackground: vi.fn() };
    service = new ItineraryService(itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService, null, null, badgeService);
  });

  it('makes its owner\'s trip public, and checks for new badges', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));
    placesRepository.getPlacesByItineraryId.mockResolvedValue([{ id: 'place-1', dayNumber: 1 }]);

    await service.setVisibility('itin-1', true, 'user-1');

    expect(itinerariesRepository.updateVisibility).toHaveBeenCalledWith('itin-1', true);
    expect(badgeService.evaluateUserInBackground).toHaveBeenCalledWith('user-1');
  });

  it('says the trip is not there when it does not exist', async () => {
    itinerariesRepository.findById.mockResolvedValue(null);

    await expect(service.setVisibility('missing', true, 'user-1')).rejects.toBeInstanceOf(NotFoundError);
    expect(itinerariesRepository.updateVisibility).not.toHaveBeenCalled();
  });

  it('refuses someone who is not its owner', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ userId: 'someone-else' }));

    await expect(service.setVisibility('itin-1', true, 'user-1')).rejects.toThrow();
    expect(itinerariesRepository.updateVisibility).not.toHaveBeenCalled();
  });

  it('refuses to make public a trip hidden by moderation, as saving the whole trip does', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false, moderationHiddenAt: new Date('2026-10-01') }));

    await expect(service.setVisibility('itin-1', true, 'user-1')).rejects.toBeInstanceOf(ConflictError);
    expect(itinerariesRepository.updateVisibility).not.toHaveBeenCalled();
  });

  it('refuses to make public a trip without places, which would show empty in Explore', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));
    placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

    await expect(service.setVisibility('itin-1', true, 'user-1')).rejects.toBeInstanceOf(ValidationError);
    expect(itinerariesRepository.updateVisibility).not.toHaveBeenCalled();
  });

  it('lets a trip without places be made private', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true }));
    placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

    await service.setVisibility('itin-1', false, 'user-1');

    expect(itinerariesRepository.updateVisibility).toHaveBeenCalledWith('itin-1', false);
  });

  it('lets a trip hidden by moderation be made private', async () => {
    itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true, moderationHiddenAt: new Date('2026-10-01') }));

    await service.setVisibility('itin-1', false, 'user-1');

    expect(itinerariesRepository.updateVisibility).toHaveBeenCalledWith('itin-1', false);
  });
});
