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

  describe('updateItinerary()', () => {
    const baseUpdateData = {
      title: 'Updated Trip',
      startDate: '2026-05-01',
      endDate: '2026-05-10',
      isPublic: false,
      places: [],
    };

    it('refuses to save a public trip with no places left, which would show empty in Explore', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: true }));

      await expect(service.updateItinerary('itin-1', { ...baseUpdateData, isPublic: true }, null, [], 'user-1')).rejects.toBeInstanceOf(ValidationError);
      expect(itinerariesRepository.update).not.toHaveBeenCalled();
    });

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
      const { isPublic, ...withoutVisibility } = baseUpdateData;

      await expect(service.updateItinerary('itin-1', withoutVisibility, null, [], 'user-1'))
        .rejects.toBeInstanceOf(ConflictError);
    });

    it('keeps a private trip private when the edit leaves isPublic out', async () => {
      itinerariesRepository.findById.mockResolvedValue(makeItinerary({ isPublic: false }));
      itinerariesRepository.update.mockResolvedValue(makeItinerary({ isPublic: false }));
      const { isPublic, ...withoutVisibility } = baseUpdateData;

      await service.updateItinerary('itin-1', withoutVisibility, null, [], 'user-1');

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

      // Regression: adding a day to a saved route, without choosing dates, stamped its country in the passport.
      it('stays a clone when it only lasts longer', async () => {
        itinerariesRepository.findById.mockResolvedValue(clone());

        await service.updateItinerary('itin-1', { ...baseUpdateData, startDate: '2026-05-01', endDate: '2026-05-11' }, null, [], 'user-1');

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

    describe('the credit of a cover taken from Wikimedia', () => {
      const credit = { author: 'Someone', license: 'CC BY-SA 2.5', licenseUrl: null, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lamedo.jpg' };
      const withDestinationPhoto = () => {
        itinerariesRepository.findById.mockResolvedValue(makeItinerary({ photoUrl: 'https://upload.wikimedia.org/Lamedo.jpg', photoPublicId: null, photoCredit: credit }));
        placesRepository.getPlacesByItineraryId.mockResolvedValue([]);
      };

      it('stays with the photo while it is kept', async () => {
        withDestinationPhoto();

        await service.updateItinerary('itin-1', { ...baseUpdateData }, null, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: 'https://upload.wikimedia.org/Lamedo.jpg', photoCredit: credit }));
      });

      it('goes when the owner uploads their own photo, which is not that author\'s', async () => {
        withDestinationPhoto();
        cloudinaryService.uploadImageFromBuffer.mockResolvedValue({ secure_url: 'https://res.cloudinary.com/own.jpg', public_id: 'own' });

        await service.updateItinerary('itin-1', { ...baseUpdateData }, { buffer: Buffer.from('x') }, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: 'https://res.cloudinary.com/own.jpg', photoCredit: null }));
      });

      it('changes with the destination, whose photo it was', async () => {
        withDestinationPhoto();
        const findPhotoOf = vi.fn().mockResolvedValue({ url: 'https://upload.wikimedia.org/Oporto.jpg', credit: { author: 'Other' } });
        service.destinationPhotoService = { findPhotoOf };

        await service.updateItinerary('itin-1', { ...baseUpdateData, location: { name: 'Porto', label: 'Porto, Portugal', lat: 41.1, lon: -8.6 } }, null, [], 'user-1');

        expect(findPhotoOf).toHaveBeenCalledWith(expect.objectContaining({ name: 'Porto' }));
        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: 'https://upload.wikimedia.org/Oporto.jpg', photoCredit: { author: 'Other' } }));
      });

      it('goes when the cover is removed', async () => {
        withDestinationPhoto();

        await service.updateItinerary('itin-1', { ...baseUpdateData, removePhoto: true }, null, [], 'user-1');

        expect(itinerariesRepository.update).toHaveBeenCalledWith('itin-1', expect.objectContaining({ photoUrl: '', photoCredit: null }));
      });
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
});
