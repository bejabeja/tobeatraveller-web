import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItineraryService } from '../../services/itineraryService.js';
import { buildItineraryServiceWithMocks } from './itineraryServiceTestSetup.js';

const foundWhereTheAIPutIt = async ({ lat, lon }) => ({ lat, lon });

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
        null, null, null, null, { findCampsiteNear, findPlaceNear: foundWhereTheAIPutIt, drivingKm: vi.fn().mockResolvedValue(null) },
      );

      it('is swapped for the nearest real campsite to that day\'s last stop', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findCampsiteNear = vi.fn()
          .mockResolvedValueOnce({ name: 'Camping Deva', label: 'Camping Deva, Gijón, España', lat: 43.51, lon: -5.61 })
          .mockResolvedValueOnce(null);

        const result = await withCampsites(findCampsiteNear).generateSmartItinerary('Asturias', 2);

        expect(findCampsiteNear).toHaveBeenNthCalledWith(1, { lat: 43.54, lon: -5.66 });
        expect(result.places[1]).toMatchObject({
          title: 'Camping Deva', label: 'Camping Deva, Gijón, España', latitude: 43.51, longitude: -5.61,
          category: 'camping', dayNumber: 1,
        });
        expect(result.places[3].title).toBe('Camping Ribadesella');
        expect(result.places[0].title).toBe('Gijón');
      });

      // Regression: a real campsite kept what the model wrote about its own ("near Poo beach, with
      // sea views" for one inland), and the model's km ("about 120 km" for a day of 20).
      describe('described by the km driven that day, never by what the model wrote', () => {
        const oneDay = () => JSON.stringify({ places: [
          { title: 'Covadonga', category: 'nature', dayNumber: 1, latitude: 43.0, longitude: -5.0, description: 'La Santina.' },
          { title: 'Camping Playa de Poo', category: 'camping', dayNumber: 1, latitude: 43.45, longitude: -5.0,
            description: 'Día 1: unos 120 km. Junto a la playa de Poo, con vistas al mar.' },
        ] });
        const withMap = (drivingKm) => new ItineraryService(
          itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
          null, null, null, null, {
            findPlaceNear: foundWhereTheAIPutIt,
            findCampsiteNear: vi.fn().mockResolvedValue({ name: 'Camping Picos de Europa', label: 'Camping Picos de Europa', lat: 43.45, lon: -5.0 }),
            drivingKm,
          },
        );

        it('measures the day by road on the map', async () => {
          aiService.generateTextPrompt.mockResolvedValue(oneDay());
          const drivingKm = vi.fn().mockResolvedValue(33.2);

          const result = await withMap(drivingKm).generateSmartItinerary('Asturias', 1, { language: 'es' });

          expect(drivingKm).toHaveBeenCalledWith([{ lat: 43.0, lon: -5.0 }, { lat: 43.45, lon: -5.0 }]);
          expect(result.places[1].description).toBe('Día 1: unos 35 km.');
          expect(result.places[0].description).toBe('La Santina.');
        });

        it('estimates it from the straight line when the map cannot measure it', async () => {
          aiService.generateTextPrompt.mockResolvedValue(oneDay());

          const result = await withMap(vi.fn().mockRejectedValue(new Error('Geoapify answered 429')))
            .generateSmartItinerary('Asturias', 1, { language: 'es' });

          expect(result.places[1].description).toBe('Día 1: unos 65 km.');
        });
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
        null, null, null, null, { findPlaceNear, findCampsiteNear: vi.fn().mockResolvedValue(null), drivingKm: vi.fn().mockResolvedValue(null) },
      );

      // Regression: the AI put the Lagos de Covadonga about 15 km south of where they are.
      it('moves a place to where the map finds it by its name, keeping the rest of what the AI wrote', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findPlaceNear = vi.fn(async ({ name, lat, lon }) => (name === 'Lagos de Covadonga' ? { lat: 43.27, lon: -4.986 } : { lat, lon }));

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(findPlaceNear).toHaveBeenCalledWith({ name: 'Lagos de Covadonga', lat: 43.13, lon: -4.99 });
        expect(result.places[1]).toMatchObject({ title: 'Lagos de Covadonga', latitude: 43.27, longitude: -4.986 });
      });

      // Regression: a weekend in the Picos de Europa proposed a "Cueva del Mundo" that is not there.
      it('leaves out a place the map cannot find near where the AI put it, as it may not exist', async () => {
        aiService.generateTextPrompt.mockResolvedValue(route());
        const findPlaceNear = vi.fn(async ({ name }) => (name === 'Lagos de Covadonga' ? { lat: 43.27, lon: -4.986 } : null));

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(result.places.map((place) => place.title)).toEqual(['Lagos de Covadonga', 'Camping Covadonga']);
      });

      // Regression: "Inicio del Ruta del Cares (Poncebos)" was not found on the map, and day 2 was left
      // with nothing to visit.
      it('keeps the places of a day the map finds none of, so no day is left without a visit', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [
          { title: 'Lagos de Covadonga', category: 'nature', dayNumber: 1, latitude: 43.13, longitude: -4.99 },
          { title: 'Camping Covadonga', category: 'camping', dayNumber: 1, latitude: 43.3, longitude: -5.05 },
          { title: 'Inicio del Ruta del Cares (Poncebos)', category: 'activity', dayNumber: 2, latitude: 43.2, longitude: -4.94 },
          { title: 'Camping Cares', category: 'camping', dayNumber: 2, latitude: 43.3, longitude: -4.8 },
        ] }));
        const findPlaceNear = vi.fn(async ({ name }) => (name === 'Lagos de Covadonga' ? { lat: 43.27, lon: -4.986 } : null));

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 2);

        expect(result.places.map((place) => place.title)).toContain('Inicio del Ruta del Cares (Poncebos)');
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

      // Regression: one lookup that timed out stopped the check of every other place, and a
      // "Quesería La Fuentona" the map does not know was proposed in the Picos de Europa.
      it('still leaves out a place the map cannot find when the lookup of another place fails', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [
          { title: 'Cangas de Onís', category: 'city', dayNumber: 1, latitude: 43.35, longitude: -5.12 },
          { title: 'Lagos de Covadonga', category: 'nature', dayNumber: 1, latitude: 43.13, longitude: -4.99 },
          { title: 'Quesería La Fuentona', category: 'local_tip', dayNumber: 1, latitude: 43.2, longitude: -4.9 },
          { title: 'Camping Covadonga', category: 'camping', dayNumber: 1, latitude: 43.3, longitude: -5.05 },
        ] }));
        const findPlaceNear = vi.fn(async ({ name, lat, lon }) => {
          if (name === 'Cangas de Onís') throw new Error('The operation was aborted due to timeout');
          return name === 'Quesería La Fuentona' ? null : { lat, lon };
        });

        const result = await withMap(findPlaceNear).generateSmartItinerary('Asturias', 1);

        expect(result.places.map((place) => place.title)).toEqual(['Cangas de Onís', 'Lagos de Covadonga', 'Camping Covadonga']);
      });
    });

    describe('the real local producers the AI chooses from', () => {
      const picos = { lat: 43.22, lon: -4.85 };
      const demues = { name: 'Queseria Demués', lat: 43.31, lon: -4.93 };
      const withProducers = (findLocalProducersNear, findPlaceNear = vi.fn(async ({ lat, lon }) => ({ lat, lon }))) => new ItineraryService(
        itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService,
        null, null, null, null,
        { findLocalProducersNear, findPlaceNear, findCampsiteNear: vi.fn().mockResolvedValue(null), drivingKm: vi.fn().mockResolvedValue(null) },
      );

      // Regression: asked for cheese in the Picos de Europa, the AI proposed cheese dairies that do not exist.
      it('gives the AI the producers on the map around the destination', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [] }));
        const findLocalProducersNear = vi.fn().mockResolvedValue([demues]);

        await withProducers(findLocalProducersNear).generateSmartItinerary('Picos de Europa', 3, { destinationCoordinates: picos });

        expect(findLocalProducersNear).toHaveBeenCalledWith(expect.objectContaining(picos));
        expect(aiService.generateTextPrompt).toHaveBeenCalledWith('Picos de Europa', 3, { destinationCoordinates: picos, localProducers: [demues] });
      });

      it('puts a producer taken from the list where the map has it, also when its name comes with another accent', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [
          { title: 'Quesería Demués', category: 'local_tip', dayNumber: 1, latitude: 43.4, longitude: -5 },
          { title: 'Camping Picos', category: 'camping', dayNumber: 1, latitude: 43.3, longitude: -4.9 },
        ] }));
        const findPlaceNear = vi.fn().mockResolvedValue(null);

        const result = await withProducers(vi.fn().mockResolvedValue([demues]), findPlaceNear).generateSmartItinerary('Picos de Europa', 1, { destinationCoordinates: picos });

        expect(result.places[0]).toMatchObject({ title: 'Quesería Demués', latitude: 43.31, longitude: -4.93 });
        expect(findPlaceNear).not.toHaveBeenCalled();
      });

      it('still plans the route when the producers cannot be looked for', async () => {
        aiService.generateTextPrompt.mockResolvedValue(JSON.stringify({ places: [] }));

        await withProducers(vi.fn().mockRejectedValue(new Error('The operation was aborted due to timeout'))).generateSmartItinerary('Picos de Europa', 3, { destinationCoordinates: picos });

        expect(aiService.generateTextPrompt).toHaveBeenCalledWith('Picos de Europa', 3, { destinationCoordinates: picos });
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
