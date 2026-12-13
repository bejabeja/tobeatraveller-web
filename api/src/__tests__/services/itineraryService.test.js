import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../../errors/ConflictError.js';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ValidationError } from '../../errors/ValidationError.js';
import { ItineraryService } from '../../services/itineraryService.js';
import { Itinerary } from '../../models/itinerary.js';

const makePlace = (id, orderIndex = 0) => ({
  id,
  orderIndex,
  infoPlace: { lat: 40.0, lon: -3.0 },
  toDTO: () => ({ id }),
});

const makeItinerary = (overrides = {}) => ({
  id: 'itin-1',
  userId: 'user-1',
  isPublic: true,
  title: 'My trip',
  photoUrl: 'https://example.com/photo.jpg',
  photoPublicId: 'public-id-123',
  places: [],
  images: [],
  addPlace: vi.fn(),
  addImage: vi.fn(),
  toDTO: vi.fn(() => ({ id: 'itin-1', title: 'My trip', places: [] })),
  ...overrides,
});

describe('ItineraryService', () => {
  let service;
  let itinerariesRepository;
  let placesRepository;
  let userRepository;
  let cloudinaryService;
  let aiService;

  beforeEach(() => {
    itinerariesRepository = {
      findById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      linkPlace: vi.fn(),
      unlinkPlace: vi.fn(),
      updatePlaceOrder: vi.fn(),
      linkImage: vi.fn(),
      unlinkImage: vi.fn(),
      getImagesByItineraryId: vi.fn().mockResolvedValue([]),
      getTotalByUserId: vi.fn(),
    };
    placesRepository = {
      getPlacesByItineraryId: vi.fn().mockResolvedValue([]),
      findByPlaceAttributes: vi.fn(),
      insertPlace: vi.fn(),
      updatePlace: vi.fn(async (placeData) => ({ id: placeData.id })),
    };
    userRepository = {};
    cloudinaryService = {
      uploadImageFromBuffer: vi.fn(),
      deleteImage: vi.fn(),
    };
    aiService = {
      generateTextPrompt: vi.fn(),
    };

    service = new ItineraryService(
      itinerariesRepository,
      placesRepository,
      userRepository,
      cloudinaryService,
      aiService
    );
  });

  describe('getItineraryById()', () => {
    it('returns itinerary DTO with places attached', async () => {
      const itinerary = makeItinerary();
      const place = makePlace('place-1');
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([place]);

      const result = await service.getItineraryById('itin-1', 'user-1');

      expect(itinerariesRepository.findById).toHaveBeenCalledWith('itin-1');
      expect(placesRepository.getPlacesByItineraryId).toHaveBeenCalledWith('itin-1');
      expect(itinerary.addPlace).toHaveBeenCalledWith(place);
      expect(itinerary.toDTO).toHaveBeenCalled();
      expect(result).toEqual({ id: 'itin-1', title: 'My trip', places: [] });
    });

    it('throws NotFoundError when itinerary does not exist', async () => {
      itinerariesRepository.findById.mockResolvedValue(null);

      await expect(service.getItineraryById('nonexistent', 'user-1'))
        .rejects.toThrow(NotFoundError);
    });

    it('returns a public itinerary to an anonymous requester', async () => {
      const itinerary = makeItinerary({ isPublic: true });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

      await expect(service.getItineraryById('itin-1', undefined)).resolves.toBeDefined();
    });

    it('throws NotFoundError for a private itinerary requested by a non-owner', async () => {
      const itinerary = makeItinerary({ isPublic: false });
      itinerariesRepository.findById.mockResolvedValue(itinerary);

      await expect(service.getItineraryById('itin-1', 'someone-else'))
        .rejects.toThrow(NotFoundError);
    });

    it('returns a private itinerary to its owner', async () => {
      const itinerary = makeItinerary({ isPublic: false });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

      await expect(service.getItineraryById('itin-1', 'user-1')).resolves.toBeDefined();
    });

    it('attaches gallery images to the itinerary', async () => {
      const itinerary = makeItinerary();
      const image = { id: 'img-1', photoUrl: 'https://cloudinary.com/a.jpg', photoPublicId: 'pub-a', orderIndex: 0 };
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([image]);

      await service.getItineraryById('itin-1', 'user-1');

      expect(itinerariesRepository.getImagesByItineraryId).toHaveBeenCalledWith('itin-1');
      expect(itinerary.addImage).toHaveBeenCalledWith(image);
    });
  });

  describe('cloneItinerary()', () => {
    it('clones a public itinerary from another user', async () => {
      const source = makeItinerary({
        id: 'itin-1',
        userId: 'owner-1',
        isPublic: true,
        photoUrl: 'https://example.com/photo.jpg',
        photoPublicId: 'owner-public-id',
      });
      const clone = makeItinerary({ id: 'itin-2', userId: 'cloner-1' });
      itinerariesRepository.findById.mockResolvedValue(source);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(clone);

      const result = await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'cloner-1', isPublic: false, photoPublicId: null, photoUrl: source.photoUrl })
      );
      expect(result).toEqual({ id: 'itin-1', title: 'My trip', places: [] });
    });

    it('does not give a clone of a trip without a photo the logo as its cover', async () => {
      const { photoUrl } = new Itinerary({ photoUrl: '' });
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'owner-1', isPublic: true, photoUrl, photoPublicId: null }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: '' }));
    });

    // Regression-in-waiting: the cover was copied before the clone was saved, so a clone that
    // failed to save left a copy nobody pointed at.
    it('deletes the copy of the cover when the clone cannot be saved', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'author-1', photoPublicId: 'orig-id', photoUrl: 'https://cdn.example.com/orig.jpg' }));
      itinerariesRepository.create.mockRejectedValue(new Error('database down'));
      cloudinaryService.copyImage = vi.fn().mockResolvedValue({ secure_url: 'https://cdn.example.com/copy.jpg', public_id: 'copy-id' });
      cloudinaryService.deleteImage = vi.fn().mockResolvedValue();

      await expect(service.cloneItinerary('itin-1', 'cloner-1')).rejects.toThrow('database down');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('copy-id');
    });

    // Regression: the clone shared the original's cover file, which disappeared when the
    // original's owner deleted their trip.
    it('gives the clone its own copy of an uploaded cover', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'author-1', photoPublicId: 'orig-id', photoUrl: 'https://cdn.example.com/orig.jpg' }));
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));
      cloudinaryService.copyImage = vi.fn().mockResolvedValue({ secure_url: 'https://cdn.example.com/copy.jpg', public_id: 'copy-id' });

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ photoUrl: 'https://cdn.example.com/copy.jpg', photoPublicId: 'copy-id' })
      );
    });

    it('still clones, with the original cover URL, when the copy fails', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'author-1', photoPublicId: 'orig-id', photoUrl: 'https://cdn.example.com/orig.jpg' }));
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));
      cloudinaryService.copyImage = vi.fn().mockRejectedValue(new Error('cloudinary down'));

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ photoUrl: 'https://cdn.example.com/orig.jpg', photoPublicId: null })
      );
    });

    it('keeps the kind of vehicle of the trip it clones', async () => {
      const source = makeItinerary({ id: 'itin-1', userId: 'owner-1', isPublic: true, vehicleType: 'car' });
      itinerariesRepository.findById.mockResolvedValue(source);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ vehicleType: 'car' }));
    });

    // Its dates and country are someone else's trip, not a place the cloner
    // has been: the passport must be able to tell it apart.
    it('remembers which itinerary the clone was made from', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'owner-1' }));
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ clonedFromItineraryId: 'itin-1' }));
    });

    it('throws NotFoundError when the source itinerary does not exist', async () => {
      itinerariesRepository.findById.mockResolvedValue(null);

      await expect(service.cloneItinerary('nonexistent', 'cloner-1'))
        .rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError when cloning a private itinerary owned by someone else', async () => {
      const source = makeItinerary({ userId: 'owner-1', isPublic: false });
      itinerariesRepository.findById.mockResolvedValue(source);

      await expect(service.cloneItinerary('itin-1', 'cloner-1'))
        .rejects.toThrow(NotFoundError);
    });

    it('allows cloning your own private itinerary', async () => {
      const source = makeItinerary({ userId: 'user-1', isPublic: false });
      const clone = makeItinerary({ id: 'itin-2' });
      itinerariesRepository.findById.mockResolvedValue(source);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(clone);

      await expect(service.cloneItinerary('itin-1', 'user-1')).resolves.toBeDefined();
    });

    it('re-inserts and links every place from the source itinerary', async () => {
      const source = makeItinerary({ isPublic: true });
      const clone = makeItinerary({ id: 'itin-2' });
      const sourcePlace = {
        name: 'Colosseum', label: 'Ancient arena', latitude: 41.89, longitude: 12.49,
        category: 'monument', orderIndex: 0, dayNumber: 1, description: 'A big arena',
      };
      const insertedPlace = makePlace('place-2', 0);
      itinerariesRepository.findById.mockResolvedValue(source);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([sourcePlace]);
      itinerariesRepository.create.mockResolvedValue(clone);
      placesRepository.insertPlace.mockResolvedValue(insertedPlace);

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(placesRepository.insertPlace).toHaveBeenCalledWith(
        expect.objectContaining({
          infoPlace: { name: 'Colosseum', label: 'Ancient arena', lat: 41.89, lon: 12.49 },
          category: 'monument',
          dayNumber: 1,
        })
      );
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledWith('itin-2', 'place-2', 0, 1, 'A big arena');
      expect(clone.addPlace).toHaveBeenCalledWith(insertedPlace);
    });

    it('rewards the referral when the clone is the cloner\'s first ever itinerary', async () => {
      const source = makeItinerary({ isPublic: true });
      const clone = makeItinerary({ id: 'itin-2' });
      const referralService = { rewardFirstItinerary: vi.fn().mockResolvedValue(undefined) };
      const serviceWithReferral = new ItineraryService(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        null, referralService
      );
      itinerariesRepository.findById.mockResolvedValue(source);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(clone);
      itinerariesRepository.getTotalByUserId.mockResolvedValue(1);

      await serviceWithReferral.cloneItinerary('itin-1', 'cloner-1');

      expect(referralService.rewardFirstItinerary).toHaveBeenCalledWith('cloner-1', 'itin-2');
    });
  });

  describe('createItinerary()', () => {
    const baseData = {
      userId: 'user-1',
      title: 'New Trip',
      places: [],
    };

    it('checks for new badges once the trip is created', async () => {
      const badgeService = { evaluateUserInBackground: vi.fn() };
      service = new ItineraryService(itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService, null, null, badgeService);
      itinerariesRepository.create.mockResolvedValue(makeItinerary());

      await service.createItinerary(baseData, null, [], 'user-1');

      expect(badgeService.evaluateUserInBackground).toHaveBeenCalledWith('user-1');
    });

    // The places are saved at the same time, so one that finishes before another must not change
    // the order the trip shows them in.
    it('keeps the places in the order they were sent even when their inserts finish out of order', async () => {
      const trip = makeItinerary();
      const placed = [];
      trip.addPlace = vi.fn((place) => placed.push(place.id));
      itinerariesRepository.create.mockResolvedValue(trip);
      placesRepository.insertPlace.mockImplementation(async (placeData) => {
        await new Promise(resolve => setTimeout(resolve, placeData.delayMs));
        return { id: placeData.name };
      });
      const places = [{ name: 'slow', delayMs: 20, orderIndex: 0 }, { name: 'fast', delayMs: 0, orderIndex: 1 }];

      await service.createItinerary({ ...baseData, places }, null, [], 'user-1');

      expect(placed).toEqual(['slow', 'fast']);
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledTimes(2);
    });

    it('keeps how long a dated trip lasts from its dates, whatever else was sent', async () => {
      itinerariesRepository.create.mockResolvedValue(makeItinerary());

      await service.createItinerary({ ...baseData, startDate: '2026-10-30', endDate: '2026-11-02', totalDays: 9 }, null, [], 'user-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ totalDays: 4 }));
    });

    it('saves an experience without a date by its days alone', async () => {
      itinerariesRepository.create.mockResolvedValue(makeItinerary());

      await service.createItinerary({ ...baseData, source: 'experience', totalDays: 5 }, null, [], 'user-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ startDate: null, endDate: null, totalDays: 5 }));
    });

    it('creates itinerary without image when no file provided', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.create.mockResolvedValue(itinerary);

      await service.createItinerary(baseData, null, [], 'user-1');

      expect(cloudinaryService.uploadImageFromBuffer).not.toHaveBeenCalled();
      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ photoUrl: '', photoPublicId: '' })
      );
    });

    it('ignores a client-supplied userId and uses the authenticated user instead', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.create.mockResolvedValue(itinerary);

      await service.createItinerary({ ...baseData, userId: 'attacker-id' }, null, [], 'user-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1' })
      );
    });

    it('uploads image to cloudinary when file is provided', async () => {
      const itinerary = makeItinerary();
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({
        secure_url: 'https://cloudinary.com/image.jpg',
        public_id: 'cloud-public-id',
      });
      itinerariesRepository.create.mockResolvedValue(itinerary);

      const file = { buffer: Buffer.from('img'), originalname: 'photo.jpg' };
      await service.createItinerary(baseData, file, [], 'user-1');

      expect(cloudinaryService.uploadImageFromBuffer).toHaveBeenCalledWith(file.buffer);
      expect(itinerariesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          photoUrl: 'https://cloudinary.com/image.jpg',
          photoPublicId: 'cloud-public-id',
        })
      );
    });

    it('links each place to the itinerary after creation', async () => {
      const place1 = makePlace('place-1', 0);
      const place2 = makePlace('place-2', 1);
      const itinerary = makeItinerary();
      const dataWithPlaces = { ...baseData, places: [place1, place2] };

      itinerariesRepository.create.mockResolvedValue(itinerary);
      placesRepository.findByPlaceAttributes.mockResolvedValue(null);
      placesRepository.insertPlace.mockResolvedValueOnce({ id: 'place-1', toDTO: () => ({}) })
        .mockResolvedValueOnce({ id: 'place-2', toDTO: () => ({}) });

      await service.createItinerary(dataWithPlaces, null, [], 'user-1');

      expect(placesRepository.insertPlace).toHaveBeenCalledTimes(2);
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledTimes(2);
    });

    it('always inserts a new place', async () => {
      const place = makePlace('place-1', 0);
      const dataWithPlaces = { ...baseData, places: [place] };
      const itinerary = makeItinerary();

      itinerariesRepository.create.mockResolvedValue(itinerary);
      placesRepository.insertPlace.mockResolvedValue({ id: 'place-1', toDTO: () => ({}) });

      await service.createItinerary(dataWithPlaces, null, [], 'user-1');

      expect(placesRepository.insertPlace).toHaveBeenCalledTimes(1);
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledWith('itin-1', 'place-1', 0, 1, null);
    });

    it('throws ConflictError when repository fails to create', async () => {
      itinerariesRepository.create.mockResolvedValue(null);

      await expect(service.createItinerary(baseData, null, [], 'user-1'))
        .rejects.toThrow(ConflictError);
    });

    it('uploads and links each gallery image, in order', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.create.mockResolvedValue(itinerary);
      cloudinaryService.uploadImageFromBuffer
        .mockResolvedValueOnce({ secure_url: 'https://cloudinary.com/a.jpg', public_id: 'pub-a' })
        .mockResolvedValueOnce({ secure_url: 'https://cloudinary.com/b.jpg', public_id: 'pub-b' });
      itinerariesRepository.linkImage
        .mockResolvedValueOnce({ id: 'img-a', photoUrl: 'https://cloudinary.com/a.jpg', photoPublicId: 'pub-a', orderIndex: 0 })
        .mockResolvedValueOnce({ id: 'img-b', photoUrl: 'https://cloudinary.com/b.jpg', photoPublicId: 'pub-b', orderIndex: 1 });

      const images = [{ buffer: Buffer.from('a') }, { buffer: Buffer.from('b') }];
      await service.createItinerary(baseData, null, images, 'user-1');

      expect(cloudinaryService.uploadImageFromBuffer).toHaveBeenCalledTimes(2);
      expect(itinerariesRepository.linkImage).toHaveBeenNthCalledWith(1, 'itin-1', 'https://cloudinary.com/a.jpg', 'pub-a', 0);
      expect(itinerariesRepository.linkImage).toHaveBeenNthCalledWith(2, 'itin-1', 'https://cloudinary.com/b.jpg', 'pub-b', 1);
      expect(itinerary.addImage).toHaveBeenCalledTimes(2);
    });

    describe('referral reward (via ReferralService)', () => {
      let referralService;
      let serviceWithReferral;

      beforeEach(() => {
        referralService = { rewardFirstItinerary: vi.fn().mockResolvedValue(undefined) };
        serviceWithReferral = new ItineraryService(
          itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
          null, referralService
        );
      });

      it('rewards the referral when this is the user\'s first ever itinerary', async () => {
        itinerariesRepository.create.mockResolvedValue(makeItinerary());
        itinerariesRepository.getTotalByUserId.mockResolvedValue(1);

        await serviceWithReferral.createItinerary(baseData, null, [], 'user-1');

        expect(referralService.rewardFirstItinerary).toHaveBeenCalledWith('user-1', 'itin-1');
      });

      it('does not reward when the user already has other itineraries', async () => {
        itinerariesRepository.create.mockResolvedValue(makeItinerary());
        itinerariesRepository.getTotalByUserId.mockResolvedValue(2);

        await serviceWithReferral.createItinerary(baseData, null, [], 'user-1');

        expect(referralService.rewardFirstItinerary).not.toHaveBeenCalled();
      });

      it('does not touch the referral repository at all without a ReferralService', async () => {
        itinerariesRepository.create.mockResolvedValue(makeItinerary());

        await service.createItinerary(baseData, null, [], 'user-1');

        expect(itinerariesRepository.getTotalByUserId).not.toHaveBeenCalled();
      });
    });
  });

  describe('deleteItinerary()', () => {
    it('throws NotFoundError when itinerary does not exist', async () => {
      itinerariesRepository.findById.mockResolvedValue(null);

      await expect(service.deleteItinerary('nonexistent', 'user-1'))
        .rejects.toThrow(NotFoundError);
    });

    it('answers not found, not unauthorized, when the requester does not own the itinerary', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);

      await expect(service.deleteItinerary('itin-1', 'someone-else'))
        .rejects.toThrow(NotFoundError);
      expect(itinerariesRepository.delete).not.toHaveBeenCalled();
    });

    it('deletes cloudinary image when photoPublicId exists', async () => {
      const itinerary = makeItinerary({ photoPublicId: 'some-public-id' });
      itinerariesRepository.findById.mockResolvedValue(itinerary);

      await service.deleteItinerary('itin-1', 'user-1');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('some-public-id');
      expect(itinerariesRepository.delete).toHaveBeenCalledWith('itin-1');
    });

    // Regression: the files were deleted before the row, so a Cloudinary failure left a trip
    // whose photos were already gone, and the owner could not delete it.
    it('still deletes the itinerary when cloudinary fails', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoPublicId: 'some-public-id' }));
      cloudinaryService.deleteImage.mockRejectedValue(new Error('cloudinary down'));

      await expect(service.deleteItinerary('itin-1', 'user-1')).resolves.toBeUndefined();

      expect(itinerariesRepository.delete).toHaveBeenCalledWith('itin-1');
    });

    it('skips cloudinary deletion when no photoPublicId', async () => {
      const itinerary = makeItinerary({ photoPublicId: null });
      itinerariesRepository.findById.mockResolvedValue(itinerary);

      await service.deleteItinerary('itin-1', 'user-1');

      expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
      expect(itinerariesRepository.delete).toHaveBeenCalledWith('itin-1');
    });

    it('deletes every gallery image from cloudinary along with the itinerary', async () => {
      const itinerary = makeItinerary({ photoPublicId: null });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a' },
        { id: 'img-b', photoPublicId: 'pub-b' },
      ]);

      await service.deleteItinerary('itin-1', 'user-1');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-a');
      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-b');
      expect(itinerariesRepository.delete).toHaveBeenCalledWith('itin-1');
    });
  });

  describe('updateItinerary()', () => {
    const baseUpdateData = {
      title: 'Updated Trip',
      startDate: '2026-05-01',
      endDate: '2026-05-10',
      places: [],
    };

    it('checks for new badges after the update (it can make a trip public or change its country)', async () => {
      const badgeService = { evaluateUserInBackground: vi.fn() };
      service = new ItineraryService(itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService, null, null, badgeService);
      itinerariesRepository.findById.mockResolvedValue(makeItinerary());

      await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

      expect(badgeService.evaluateUserInBackground).toHaveBeenCalledWith('user-1');
    });

    describe('the translations of an official route', () => {
      const withTranslations = () => {
        const itineraryTranslationService = { forgetTripTranslation: vi.fn(), forgetStopTranslations: vi.fn() };
        service = new ItineraryService(
          itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
          null, null, null, null, null, itineraryTranslationService,
        );
        return itineraryTranslationService;
      };
      const route = { title: 'Asturias by van', description: 'Green Spain.', location: { label: 'Asturias, Spain' } };
      const campsite = { id: 'place-1', name: 'Campsite near Cudillero', description: 'Day 1: about 60 km.', orderIndex: 0 };
      const keptStop = { id: 'place-1', orderIndex: 0, description: 'Day 1: about 60 km.', infoPlace: { name: 'Campsite near Cudillero' } };

      beforeEach(() => {
        itinerariesRepository.findById.mockResolvedValue(makeItinerary(route));
        placesRepository.getPlacesByItineraryId.mockResolvedValue([campsite]);
        placesRepository.updatePlace.mockImplementation(async (placeData) => ({ id: placeData.id }));
      });

      // Regression: making an official route private deleted its Spanish version.
      it('keeps them when only the visibility changes', async () => {
        const translations = withTranslations();

        await service.updateItinerary('itin-1', { ...baseUpdateData, ...route, isPublic: false, places: [keptStop] }, null, [], 'user-1');

        expect(translations.forgetTripTranslation).not.toHaveBeenCalled();
        expect(translations.forgetStopTranslations).toHaveBeenCalledWith('itin-1', []);
      });

      // Regression: a trip with no description sent back as "" by the form lost its translation.
      it('keeps the trip\'s when an empty description comes back as an empty text', async () => {
        const translations = withTranslations();
        itinerariesRepository.findById.mockResolvedValue(makeItinerary({ ...route, description: null }));

        await service.updateItinerary('itin-1', { ...baseUpdateData, ...route, description: '', places: [keptStop] }, null, [], 'user-1');

        expect(translations.forgetTripTranslation).not.toHaveBeenCalled();
      });

      it('forgets the trip\'s when its title changes', async () => {
        const translations = withTranslations();

        await service.updateItinerary('itin-1', { ...baseUpdateData, ...route, title: 'Asturias in winter', places: [keptStop] }, null, [], 'user-1');

        expect(translations.forgetTripTranslation).toHaveBeenCalledWith('itin-1');
      });

      // Regression: with two nights at one campsite, one night's text was taken for a change to the other's.
      it('keeps those of a campsite stopped at twice when neither night changed', async () => {
        const translations = withTranslations();
        const secondNight = { ...campsite, description: 'Day 2: a rest day.', orderIndex: 1 };
        placesRepository.getPlacesByItineraryId.mockResolvedValue([campsite, secondNight]);

        await service.updateItinerary('itin-1', {
          ...baseUpdateData, ...route,
          places: [keptStop, { ...keptStop, orderIndex: 1, description: 'Day 2: a rest day.' }],
        }, null, [], 'user-1');

        expect(translations.forgetStopTranslations).toHaveBeenCalledWith('itin-1', []);
      });

      it('saves the trip even when its translations cannot be forgotten', async () => {
        const translations = withTranslations();
        translations.forgetTripTranslation.mockRejectedValue(new Error('database busy'));

        await expect(service.updateItinerary('itin-1', { ...baseUpdateData, ...route, title: 'Asturias in winter', places: [keptStop] }, null, [], 'user-1'))
          .resolves.not.toThrow();
        expect(itinerariesRepository.update).toHaveBeenCalled();
      });

      it('forgets a stop\'s when what is written on it changes', async () => {
        const translations = withTranslations();

        await service.updateItinerary('itin-1', {
          ...baseUpdateData, ...route, places: [{ ...keptStop, description: 'Day 1: about 70 km.' }],
        }, null, [], 'user-1');

        expect(translations.forgetStopTranslations).toHaveBeenCalledWith('itin-1', ['place-1']);
      });
    });

    // Regression guard: a trip the team hid after a report must not be published again by its owner.
    it('does not let the owner publish again a trip the team hid', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ moderationHiddenAt: new Date('2026-10-01') }));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData, isPublic: true }, null, [], 'user-1'))
        .rejects.toBeInstanceOf(ConflictError);
    });

    // Regression: an edit that left isPublic out was written as public, which published
    // a private trip and lifted the moderation hide.
    it('does not publish a trip the team hid when the edit leaves isPublic out', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true, moderationHiddenAt: new Date('2026-10-01') }));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1'))
        .rejects.toBeInstanceOf(ConflictError);
    });

    it('keeps a private trip private when the edit leaves isPublic out', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));
      itinerariesRepository.update.mockResolvedValue(makeItinerary({ isPublic: false }));

      await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

      expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ isPublic: false }));
    });

    it('still lets the owner edit a hidden trip while it stays private', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ moderationHiddenAt: new Date('2026-10-01') }));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData, isPublic: false }, null, [], 'user-1'))
        .resolves.not.toThrow();
    });

    it('lets an experience drop its date', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ source: 'experience' }));

      await service.updateItinerary('itin-1', { ...baseUpdateData, startDate: null, endDate: null, totalDays: 6 }, null, [], 'user-1');

      expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ startDate: null, endDate: null, totalDays: 6 }));
    });

    it('refuses to leave a regular trip without dates', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ source: 'itinerary' }));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData, startDate: null, endDate: null, totalDays: 6 }, null, [], 'user-1'))
        .rejects.toThrow(ValidationError);
      expect(itinerariesRepository.update).not.toHaveBeenCalled();
    });

    describe('a cloned itinerary', () => {
      const clone = () => makeItinerary({
        clonedFromItineraryId: 'original-1', startDate: new Date(2026, 4, 1), endDate: new Date(2026, 4, 10),
      });

      it('stays a clone while its dates are the original trip\'s', async () => {
        itinerariesRepository.findById.mockResolvedValue(clone());

        await service.updateItinerary('itin-1', { ...baseUpdateData, startDate: '2026-05-01', endDate: '2026-05-10' }, null, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ clonedFromItineraryId: 'original-1' }));
      });

      // New dates mean the user is doing that trip themselves: from then on
      // it can stamp its country in their passport.
      it('becomes the user\'s own trip once they change its dates', async () => {
        itinerariesRepository.findById.mockResolvedValue(clone());

        await service.updateItinerary('itin-1', { ...baseUpdateData, startDate: '2026-08-01', endDate: '2026-08-10' }, null, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ clonedFromItineraryId: null }));
      });

      it('never marks as a clone a trip that was not cloned', async () => {
        itinerariesRepository.findById.mockResolvedValue(makeItinerary({ clonedFromItineraryId: null }));

        await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ clonedFromItineraryId: null }));
      });
    });

    it('throws NotFoundError when itinerary does not exist', async () => {
      itinerariesRepository.findById.mockResolvedValue(null);

      await expect(service.updateItinerary('nonexistent', baseUpdateData, null, [], 'user-1'))
        .rejects.toThrow(NotFoundError);
    });

    it('answers not found, not unauthorized, when the requester does not own the itinerary', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'someone-else'))
        .rejects.toThrow(NotFoundError);
      expect(itinerariesRepository.update).not.toHaveBeenCalled();
    });

    it('preserves existing image when no new file is provided', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

      await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

      expect(cloudinaryService.uploadImageFromBuffer).not.toHaveBeenCalled();
      expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
      expect(itinerariesRepository.update).toHaveBeenCalledWith(
        'itin-1',
        expect.objectContaining({
          photoUrl: 'https://example.com/photo.jpg',
          photoPublicId: 'public-id-123',
        })
      );
    });

    // Regression: "Remove" on the cover only cleared the form; saved, the trip kept its photo.
    it('removes the cover when asked to, and deletes its file only once the trip is saved', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoPublicId: 'old-public-id' }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      const order = [];
      itinerariesRepository.update.mockImplementation(async () => { order.push('saved'); });
      cloudinaryService.deleteImage.mockImplementation(async () => { order.push('file deleted'); });

      await service.updateItinerary('itin-1', { ...baseUpdateData, removePhoto: true }, null, [], 'user-1');

      expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: '', photoPublicId: null }));
      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('old-public-id');
      expect(order).toEqual(['saved', 'file deleted']);
    });

    it('keeps the cover file when the trip could not be saved', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoPublicId: 'old-public-id' }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.update.mockRejectedValue(new Error('db down'));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData, removePhoto: true }, null, [], 'user-1')).rejects.toThrow('db down');

      expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
    });

    it('puts in a new cover photo instead of removing it when one comes with the trip', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoPublicId: 'old-public-id' }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({ secure_url: 'https://cloudinary.com/new.jpg', public_id: 'new-public-id' });

      await service.updateItinerary('itin-1', { ...baseUpdateData, removePhoto: true }, { buffer: Buffer.from('img') }, [], 'user-1');

      expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: 'https://cloudinary.com/new.jpg', photoPublicId: 'new-public-id' }));
    });

    it('deletes old image and uploads new one when file is provided', async () => {
      const itinerary = makeItinerary({ photoPublicId: 'old-public-id' });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({
        secure_url: 'https://cloudinary.com/new.jpg',
        public_id: 'new-public-id',
      });

      const file = { buffer: Buffer.from('img'), originalname: 'new.jpg' };
      await service.updateItinerary('itin-1', { ...baseUpdateData }, file, [], 'user-1');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('old-public-id');
      expect(cloudinaryService.uploadImageFromBuffer).toHaveBeenCalledWith(file.buffer);
      expect(itinerariesRepository.update).toHaveBeenCalledWith(
        'itin-1',
        expect.objectContaining({
          photoUrl: 'https://cloudinary.com/new.jpg',
          photoPublicId: 'new-public-id',
        })
      );
    });

    // Regression: the repository's model shows the logo for a trip without a photo, and
    // saving it back stored the logo as the trip's own cover.
    it('keeps a trip without a photo without one when it is saved without a new photo', async () => {
      const { photoUrl } = new Itinerary({ photoUrl: '' });
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoUrl, photoPublicId: null }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);

      await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

      expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: '' }));
    });

    it('uploads new image without deleting when itinerary has no previous image', async () => {
      const itinerary = makeItinerary({ photoPublicId: null, photoUrl: '' });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({
        secure_url: 'https://cloudinary.com/first.jpg',
        public_id: 'first-public-id',
      });

      const file = { buffer: Buffer.from('img'), originalname: 'first.jpg' };
      await service.updateItinerary('itin-1', { ...baseUpdateData }, file, [], 'user-1');

      expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
      expect(cloudinaryService.uploadImageFromBuffer).toHaveBeenCalled();
    });

    it('unlinks places removed from the itinerary', async () => {
      const existing1 = makePlace('place-1', 0);
      const existing2 = makePlace('place-2', 1);
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([existing1, existing2]);

      // Only place-1 remains in the update
      const updateData = { ...baseUpdateData, places: [{ id: 'place-1', orderIndex: 0 }] };
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(itinerariesRepository.unlinkPlace).toHaveBeenCalledWith('itin-1', 'place-2');
      expect(itinerariesRepository.unlinkPlace).not.toHaveBeenCalledWith('itin-1', 'place-1');
    });

    it('updates order of existing places', async () => {
      const existing = makePlace('place-1', 0);
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([existing]);

      const placeUpdate = { id: 'place-1', orderIndex: 2 };
      const updateData = { ...baseUpdateData, places: [placeUpdate] };
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(placesRepository.updatePlace).toHaveBeenCalledWith(placeUpdate, 'itin-1');
      expect(itinerariesRepository.updatePlaceOrder).toHaveBeenCalledWith('itin-1', { ...placeUpdate, description: null });
    });

    // Regression: moving a stop of a trip whose place is shared (a cloned trip) was answered with
    // success and changed nothing; the stop now goes to the place at the new coordinates.
    it('moves a stop to the place at its new coordinates when the old place is shared', async () => {
      const existing = makePlace('place-1', 0);
      itinerariesRepository.findById.mockResolvedValue(makeItinerary());
      placesRepository.getPlacesByItineraryId.mockResolvedValue([existing]);
      placesRepository.updatePlace.mockResolvedValue({ id: 'place-new' });

      const placeUpdate = { id: 'place-1', orderIndex: 1, dayNumber: 2, description: 'new view' };
      await service.updateItinerary('itin-1', { ...baseUpdateData, places: [placeUpdate] }, null, [], 'user-1');

      expect(itinerariesRepository.unlinkPlace).toHaveBeenCalledWith('itin-1', 'place-1');
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledWith('itin-1', 'place-new', 1, 2, 'new view');
      expect(itinerariesRepository.updatePlaceOrder).not.toHaveBeenCalled();
    });

    it('inserts and links new places not previously in the itinerary', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      placesRepository.insertPlace.mockResolvedValue({ id: 'new-place', toDTO: () => ({}) });

      const newPlace = { id: undefined, orderIndex: 0, infoPlace: { lat: 1, lon: 2 } };
      const updateData = { ...baseUpdateData, places: [newPlace] };
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(placesRepository.insertPlace).toHaveBeenCalledWith(newPlace);
      expect(itinerariesRepository.linkPlace).toHaveBeenCalledWith('itin-1', 'new-place', 0, 1, null);
    });

    it('deletes from cloudinary and unlinks gallery images not in keepImageIds', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a' },
        { id: 'img-b', photoPublicId: 'pub-b' },
      ]);

      const updateData = { ...baseUpdateData, keepImageIds: ['img-a'] };
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-b');
      expect(cloudinaryService.deleteImage).not.toHaveBeenCalledWith('pub-a');
      expect(itinerariesRepository.unlinkImage).toHaveBeenCalledWith('itin-1', 'img-b');
      expect(itinerariesRepository.unlinkImage).not.toHaveBeenCalledWith('itin-1', 'img-a');
    });

    it('uploads and links new gallery images after the kept ones, without colliding order', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a' },
      ]);
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({ secure_url: 'https://cloudinary.com/new.jpg', public_id: 'pub-new' });
      itinerariesRepository.linkImage.mockResolvedValue({ id: 'img-new', photoUrl: 'https://cloudinary.com/new.jpg', photoPublicId: 'pub-new', orderIndex: 1 });

      const updateData = { ...baseUpdateData, keepImageIds: ['img-a'] };
      const newImages = [{ buffer: Buffer.from('new') }];
      await service.updateItinerary('itin-1', updateData, null, newImages, 'user-1');

      expect(itinerariesRepository.linkImage).toHaveBeenCalledWith('itin-1', 'https://cloudinary.com/new.jpg', 'pub-new', 1);
    });

    it('leaves the gallery untouched when keepImageIds is not sent at all (e.g. the Experience edit flow)', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a' },
        { id: 'img-b', photoPublicId: 'pub-b' },
      ]);

      const updateData = { ...baseUpdateData }; // no keepImageIds field
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(cloudinaryService.deleteImage).not.toHaveBeenCalled();
      expect(itinerariesRepository.unlinkImage).not.toHaveBeenCalled();
    });

    it('deletes every image when keepImageIds is explicitly sent as an empty array', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a' },
      ]);

      const updateData = { ...baseUpdateData, keepImageIds: [] };
      await service.updateItinerary('itin-1', updateData, null, [], 'user-1');

      expect(cloudinaryService.deleteImage).toHaveBeenCalledWith('pub-a');
      expect(itinerariesRepository.unlinkImage).toHaveBeenCalledWith('itin-1', 'img-a');
    });

    it('appends new images after the highest surviving order_index instead of keepImageIds.size, even when a non-trailing image was removed', async () => {
      const itinerary = makeItinerary();
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      itinerariesRepository.getImagesByItineraryId.mockResolvedValue([
        { id: 'img-a', photoPublicId: 'pub-a', orderIndex: 0 },
        { id: 'img-b', photoPublicId: 'pub-b', orderIndex: 1 },
        { id: 'img-c', photoPublicId: 'pub-c', orderIndex: 2 },
      ]);
      cloudinaryService.uploadImageFromBuffer.mockResolvedValue({ secure_url: 'https://cloudinary.com/new.jpg', public_id: 'pub-new' });
      itinerariesRepository.linkImage.mockResolvedValue({ id: 'img-new', photoUrl: 'https://cloudinary.com/new.jpg', photoPublicId: 'pub-new', orderIndex: 3 });

      // remove the middle image (img-b), keep img-a and img-c
      const updateData = { ...baseUpdateData, keepImageIds: ['img-a', 'img-c'] };
      const newImages = [{ buffer: Buffer.from('new') }];
      await service.updateItinerary('itin-1', updateData, null, newImages, 'user-1');

      // keepImageIds.size (2) would collide with kept img-c's own order_index (2); must be 3 instead
      expect(itinerariesRepository.linkImage).toHaveBeenCalledWith('itin-1', 'https://cloudinary.com/new.jpg', 'pub-new', 3);
    });
  });

  describe('generateSmartItinerary()', () => {
    it('returns parsed JSON from AI service', async () => {
      const aiResponse = JSON.stringify([{ day: 1, activities: ['Visit museum'] }]);
      aiService.generateTextPrompt.mockResolvedValue(aiResponse);

      const result = await service.generateSmartItinerary('Tokyo', 3);

      expect(aiService.generateTextPrompt).toHaveBeenCalledWith('Tokyo', 3, {});
      expect(result).toEqual([{ day: 1, activities: ['Visit museum'] }]);
    });

    // Regression: the model sometimes answers "museum", a category the app does not have, and
    // saving the generated trip failed on it with "Something went wrong".
    it('turns a place category the app does not have into "other", so the generated trip can be saved', async () => {
      aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [
        { title: 'Museo de Bellas Artes de Asturias', category: 'museum', dayNumber: 1 },
        { title: 'Cudillero', category: 'city', dayNumber: 1 },
      ] }));

      const result = await service.generateSmartItinerary('Asturias', 1);

      expect(result.places.map((place) => place.category)).toEqual(['other', 'city']);
    });

    it('turns a flight or a vineyard the AI still gives into "other", as they are not offered for a route in a van', async () => {
      aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [
        { title: 'Aeropuerto de Asturias', category: 'flight', dayNumber: 1 },
        { title: 'Bodega Monasterio de Corias', category: 'vineyard', dayNumber: 1 },
      ] }));

      const result = await service.generateSmartItinerary('Asturias', 1);

      expect(result.places.map((place) => place.category)).toEqual(['other', 'other']);
    });

    // Regression: a trip planned with AI was saved without a budget.
    describe('the estimated budget of the trip', () => {
      const answering = (estimatedBudget) => aiService.generateTextPrompt.mockResolvedValue(
        JSON.stringify({ places: [], estimatedBudget }),
      );

      it('comes back rounded to whole euros when the model gives an amount', async () => {
        answering(845.6);

        const result = await service.generateSmartItinerary('Asturias', 7);

        expect(result.estimatedBudget).toBe(846);
      });

      it('comes back as a number when the model writes the amount as text', async () => {
        answering('1200');

        const result = await service.generateSmartItinerary('Asturias', 7);

        expect(result.estimatedBudget).toBe(1200);
      });

      it.each([['missing', null], ['not a number', 'about a thousand'], ['zero', 0], ['negative', -50], ['too large for the column', 1e9]])(
        'comes back empty when the amount is %s',
        async (_case, estimatedBudget) => {
          answering(estimatedBudget);

          const result = await service.generateSmartItinerary('Asturias', 7);

          expect(result.estimatedBudget).toBeNull();
        },
      );
    });

    // Regression: the model named campsites that do not exist ("Camping Gijón", "Camping Avilés").
    describe('the place to sleep at the end of each day', () => {
      const route = () => JSON.stringify({ places: [
        { title: 'Gijón', category: 'city', dayNumber: 1, latitude: 43.54, longitude: -5.66, description: 'Paseo por Cimavilla.' },
        { title: 'Camping Gijón', category: 'camping', dayNumber: 1, latitude: 43.5, longitude: -5.7, description: 'Día 1: unos 30 km. Parcelas junto al mar.' },
        { title: 'Ribadesella', category: 'city', dayNumber: 2, latitude: 43.46, longitude: -5.06 },
        { title: 'Camping Ribadesella', category: 'camping', dayNumber: 2, latitude: 43.4, longitude: -5.1 },
      ] });
      const withCampsites = (findCampsiteNear) => new ItineraryService(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        null, null, null, null, { findCampsiteNear, findPlaceNear: vi.fn().mockResolvedValue(null) },
      );

      it('is swapped for the nearest real campsite to that day\'s last stop, keeping what was written about the day', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findCampsiteNear = vi.fn()
          .mockResolvedValueOnce({ name: 'Camping Deva', label: 'Camping Deva, Gijón, España', lat: 43.51, lon: -5.61 })
          .mockResolvedValueOnce(null);

        const result = await withCampsites(findCampsiteNear).generateSmartItinerary('Asturias', 2);

        expect(findCampsiteNear).toHaveBeenNthCalledWith(1, { lat: 43.54, lon: -5.66 });
        expect(result.places[1]).toMatchObject({
          title: 'Camping Deva', label: 'Camping Deva, Gijón, España', latitude: 43.51, longitude: -5.61,
          category: 'camping', dayNumber: 1, description: 'Día 1: unos 30 km. Parcelas junto al mar.',
        });
        expect(result.places[3].title).toBe('Camping Ribadesella');
        expect(result.places[0].title).toBe('Gijón');
      });

      it('stays as the model gave it when the map cannot be asked, and the route still comes back', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findCampsiteNear = vi.fn().mockRejectedValue(new Error('Geoapify answered 429'));

        const result = await withCampsites(findCampsiteNear).generateSmartItinerary('Asturias', 2);

        expect(result.places.map((place) => place.title)).toEqual(['Gijón', 'Camping Gijón', 'Ribadesella', 'Camping Ribadesella']);
        expect(findCampsiteNear).toHaveBeenCalledTimes(1);
      });
    });

    describe('where each place is', () => {
      const route = () => JSON.stringify({ places: [
        { title: 'Cangas de Onís', category: 'city', dayNumber: 1, latitude: 43.35, longitude: -5.13 },
        { title: 'Lagos de Covadonga', category: 'nature', dayNumber: 1, latitude: 43.13, longitude: -4.99 },
        { title: 'Camping Covadonga', category: 'camping', dayNumber: 1, latitude: 43.3, longitude: -5.05 },
      ] });
      const withMap = (findPlaceNear) => new ItineraryService(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        null, null, null, null, { findPlaceNear, findCampsiteNear: vi.fn().mockResolvedValue(null) },
      );

      // Regression: the AI put the Lagos de Covadonga about 15 km south of where they are.
      it('moves a place to where the map finds it by its name, keeping the rest of what the AI wrote', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findPlaceNear = vi.fn(async ({ name }) => (name === 'Lagos de Covadonga' ? { lat: 43.27, lon: -4.986 } : null));

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(findPlaceNear).toHaveBeenCalledWith({ name: 'Lagos de Covadonga', lat: 43.13, lon: -4.99 });
        expect(result.places[1]).toMatchObject({ title: 'Lagos de Covadonga', latitude: 43.27, longitude: -4.986 });
        expect(result.places[0]).toMatchObject({ latitude: 43.35, longitude: -5.13 });
      });

      it('leaves the places to sleep to the campsite search', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findPlaceNear = vi.fn().mockResolvedValue(null);

        await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(findPlaceNear.mock.calls.map(([query]) => query.name)).toEqual(['Cangas de Onís', 'Lagos de Covadonga']);
      });

      it('keeps the coordinates the AI gave when the map cannot be asked, and the route still comes back', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findPlaceNear = vi.fn().mockRejectedValue(new Error('Geoapify answered 429'));

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(result.places.map((place) => place.latitude)).toEqual([43.35, 43.13, 43.3]);
      });
    });

    it('throws descriptive error when AI returns invalid JSON', async () => {
      aiService.generateTextPrompt.mockResolvedValue('not valid json {{');

      await expect(service.generateSmartItinerary('Paris', 2))
        .rejects.toThrow('AI returned invalid JSON for destination "Paris"');
    });

    describe('monthly quota (via the audit log)', () => {
      let auditLogService;
      let serviceWithQuota;
      const actingUser = { id: 'user-1', username: 'jane' };

      beforeEach(() => {
        auditLogService = {
          getFiltered: vi.fn().mockResolvedValue({ entries: [], total: 0 }),
          log: vi.fn(),
        };
        serviceWithQuota = new ItineraryService(
          itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService, auditLogService
        );
      });

      it('generates normally and logs the event when under the monthly limit', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ day: 1 }));

        const result = await serviceWithQuota.generateSmartItinerary('Rome', 3, {}, actingUser);

        expect(result).toEqual({ day: 1 });
        expect(auditLogService.log).toHaveBeenCalledWith({
          actorId: 'user-1', actorUsername: 'jane',
          action: 'ai_itinerary_generated',
          metadata: { destination: 'Rome', totalDays: 3 },
        });
      });

      it('checks usage since the start of the current month for that user only', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ day: 1 }));

        await serviceWithQuota.generateSmartItinerary('Rome', 3, {}, actingUser);

        const filters = auditLogService.getFiltered.mock.calls[0][0];
        expect(filters.actorId).toBe('user-1');
        expect(filters.action).toBe('ai_itinerary_generated');
        expect(new Date(filters.dateFrom).getDate()).toBe(1);
      });

      it('throws TooManyRequestsError once the monthly limit is reached, without calling the AI', async () => {
        auditLogService.getFiltered.mockResolvedValue({ entries: [], total: 50 });

        await expect(serviceWithQuota.generateSmartItinerary('Rome', 3, {}, actingUser))
          .rejects.toThrow('Monthly AI itinerary limit reached');
        expect(aiService.generateTextPrompt).not.toHaveBeenCalled();
      });

      it('does not check or log usage when no acting user is given (e.g. system/internal calls)', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ day: 1 }));

        await serviceWithQuota.generateSmartItinerary('Rome', 3);

        expect(auditLogService.getFiltered).not.toHaveBeenCalled();
        expect(auditLogService.log).not.toHaveBeenCalled();
      });
    });
  });
});
