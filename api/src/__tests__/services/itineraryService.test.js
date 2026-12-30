import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../../errors/ConflictError.js';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ValidationError } from '../../errors/ValidationError.js';
import { ItineraryService } from '../../services/itineraryService.js';
import { Itinerary } from '../../models/itinerary.js';
import { buildItineraryServiceWithMocks, makeItinerary, makePlace } from './itineraryServiceTestSetup.js';

describe('ItineraryService', () => {
  let service;
  let itinerariesRepository;
  let placesRepository;
  let userRepository;
  let cloudinaryService;
  let aiService;

  beforeEach(() => {
    ({ service, itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService } = buildItineraryServiceWithMocks());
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
      expect(result).toEqual({ id: 'itin-1', title: 'My trip', originalTitle: itinerary.title, places: [], savedTripId: null });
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

    it("says which of the viewer's trips is their copy of it", async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ userId: 'owner-1', isPublic: true }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.findCopyId.mockResolvedValue('copy-1');

      await expect(service.getItineraryById('itin-1', 'viewer-1')).resolves.toMatchObject({ savedTripId: 'copy-1' });
      expect(itinerariesRepository.findCopyId).toHaveBeenCalledWith('itin-1', 'viewer-1');
    });

    // Regression: the visits to a route were counted apart in each language it is read in.
    it('says the title as it was written, next to the translated one', async () => {
      const itinerary = makeItinerary({ userId: 'owner-1', isPublic: true, title: 'Asturias by Van' });
      itinerary.toDTO = () => ({ title: itinerary.title });
      itinerariesRepository.findById.mockResolvedValue(itinerary);
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      service.itineraryTranslationService = {
        translateItinerary: async (trip) => { trip.title = 'Asturias en furgo'; },
      };

      await expect(service.getItineraryById('itin-1', 'viewer-1', 'es'))
        .resolves.toMatchObject({ title: 'Asturias en furgo', originalTitle: 'Asturias by Van' });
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
    // Regression: keeping the same route twice left two copies of it among one's trips.
    it('returns the copy they already have of a route instead of making another', async () => {
      const source = makeItinerary({ id: 'itin-1', userId: 'owner-1', isPublic: true });
      const copy = makeItinerary({ id: 'copy-1', userId: 'cloner-1' });
      itinerariesRepository.findById.mockImplementation(async (id) => (id === 'copy-1' ? copy : source));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.findCopyId.mockResolvedValue('copy-1');

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).not.toHaveBeenCalled();
      expect(copy.toDTO).toHaveBeenCalled();
    });

    it("duplicates one's own trip as many times as asked", async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ id: 'itin-1', userId: 'user-1' }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'user-1' }));
      itinerariesRepository.findCopyId.mockResolvedValue('itin-0');

      await service.cloneItinerary('itin-1', 'user-1');

      expect(itinerariesRepository.create).toHaveBeenCalledTimes(1);
    });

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

    it('keeps who took the destination photo of the original, as the clone shows the same photo', async () => {
      const credit = { author: 'Someone', license: 'CC BY-SA 2.5', licenseUrl: null, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lamedo.jpg' };
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ userId: 'owner-1', photoUrl: 'https://upload.wikimedia.org/Lamedo.jpg', photoPublicId: null, photoCredit: credit }));
      placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      itinerariesRepository.create.mockResolvedValue(makeItinerary({ id: 'itin-2', userId: 'cloner-1' }));

      await service.cloneItinerary('itin-1', 'cloner-1');

      expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: 'https://upload.wikimedia.org/Lamedo.jpg', photoCredit: credit }));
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
      isPublic: false,
      places: [],
    };

    it('refuses a public trip without places, which would show empty in Explore', async () => {
      await expect(service.createItinerary({ ...baseData, isPublic: true }, null, [], 'user-1')).rejects.toBeInstanceOf(ValidationError);
      expect(itinerariesRepository.create).not.toHaveBeenCalled();
    });

    it('takes a trip as public when it does not say, so one without places is refused too', async () => {
      const { isPublic, ...withoutVisibility } = baseData;

      await expect(service.createItinerary(withoutVisibility, null, [], 'user-1')).rejects.toBeInstanceOf(ValidationError);
    });

    describe('the cover of a trip saved without a photo', () => {
      const picos = { name: 'Picos de Europa', label: 'Picos de Europa, España', lat: 43.2, lon: -4.85 };
      const lamedo = {
        url: 'https://upload.wikimedia.org/Lamedo.jpg',
        credit: { author: 'Someone', license: 'CC BY-SA 2.5', licenseUrl: null, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lamedo.jpg' },
      };
      const withPhotos = (findPhotoOf) => new ItineraryService(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        null, null, null, null, null, null, { findPhotoOf },
      );

      beforeEach(() => itinerariesRepository.create.mockResolvedValue(makeItinerary()));

      it('is a free photo of its destination, saved with its author and licence', async () => {
        const findPhotoOf = vi.fn().mockResolvedValue(lamedo);

        await withPhotos(findPhotoOf).createItinerary({ ...baseData, location: picos }, null, [], 'user-1', 'es');

        expect(findPhotoOf).toHaveBeenCalledWith({ name: 'Picos de Europa', lat: 43.2, lon: -4.85, language: 'es' });
        expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: lamedo.url, photoPublicId: '', photoCredit: lamedo.credit }));
      });

      it('looks for the photo in the default language when none is given', async () => {
        const findPhotoOf = vi.fn().mockResolvedValue(null);

        await withPhotos(findPhotoOf).createItinerary({ ...baseData, location: picos }, null, [], 'user-1');

        expect(findPhotoOf.mock.calls[0][0].language).toBeUndefined();
      });

      it('is the drawn one when no photo of the destination is found', async () => {
        await withPhotos(vi.fn().mockResolvedValue(null)).createItinerary({ ...baseData, location: picos }, null, [], 'user-1');

        expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: '', photoCredit: null }));
      });

      it('is the drawn one when the photos cannot be looked for, and the trip is still saved', async () => {
        await withPhotos(vi.fn().mockRejectedValue(new Error('Wikimedia answered 429'))).createItinerary({ ...baseData, location: picos }, null, [], 'user-1');

        expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: '', photoCredit: null }));
      });

      it('is never looked for when the trip comes with its own photo', async () => {
        const findPhotoOf = vi.fn();
        cloudinaryService.uploadImageFromBuffer = vi.fn().mockResolvedValue({ secure_url: 'https://res.cloudinary.com/own.jpg', public_id: 'own' });

        await withPhotos(findPhotoOf).createItinerary({ ...baseData, location: picos }, { buffer: Buffer.from('x') }, [], 'user-1');

        expect(findPhotoOf).not.toHaveBeenCalled();
        expect(itinerariesRepository.create).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: 'https://res.cloudinary.com/own.jpg', photoCredit: null }));
      });
    });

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
});
