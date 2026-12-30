import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItineraryTranslationService } from '../../services/itineraryTranslationService.js';

const OFFICIAL_ACCOUNT = 'official-1';
const VISITOR = 'visitor-1';

const trip = () => ({
    id: 'trip-1',
    userId: OFFICIAL_ACCOUNT,
    title: '7 Days in Asturias by Van',
    description: 'Green Spain by van.',
    location: { name: 'Asturias', label: 'Asturias, Spain' },
    places: [
        { id: 'campsite', name: 'Campsite near Aljezur', description: 'Day 4: about 40 km.', dayNumber: 4, orderIndex: 2 },
        { id: 'campsite', name: 'Campsite near Aljezur', description: 'Day 5: about 25 km.', dayNumber: 5, orderIndex: 2 },
        { id: 'castle', name: 'Aljezur Castle', description: 'A short climb.', dayNumber: 5, orderIndex: 0 },
    ],
});

const SPANISH_TRIP = { itineraryId: 'trip-1', language: 'es', title: '7 días por Asturias en furgo', description: 'La España verde en furgo.', locationLabel: 'Asturias, España' };
const SPANISH_STOPS = [
    { placeId: 'campsite', dayNumber: 4, orderIndex: 2, language: 'es', title: 'Camping cerca de Aljezur', description: 'Día 4: unos 40 km.' },
    { placeId: 'campsite', dayNumber: 5, orderIndex: 2, language: 'es', title: 'Camping cerca de Aljezur', description: 'Día 5: unos 25 km.' },
];

describe('ItineraryTranslationService', () => {
    let repository;
    let service;

    beforeEach(() => {
        repository = {
            findByItineraryIds: vi.fn().mockResolvedValue([SPANISH_TRIP]),
            findPlacesByItineraryId: vi.fn().mockResolvedValue(SPANISH_STOPS),
            deleteByItineraryId: vi.fn(),
        };
        service = new ItineraryTranslationService(repository);
    });

    // Regression: the official routes showed in English on the Spanish site.
    it('shows a trip in the language asked for when it has a translation', async () => {
        const [translated] = await service.translateItineraries([trip()], 'es', VISITOR);

        expect(translated.title).toBe('7 días por Asturias en furgo');
        expect(translated.description).toBe('La España verde en furgo.');
        expect(translated.location).toEqual({ name: 'Asturias', label: 'Asturias, España' });
        expect(repository.findByItineraryIds).toHaveBeenCalledWith(['trip-1'], ['es', 'en']);
    });

    // Regression: the cards in Home, Explore and the search showed "Pyrenees" on the Spanish site,
    // as only the long label of the place was translated, not the short name they show.
    it('shows the short name of the place in the language asked for, for the cards', async () => {
        const pyrenees = { ...trip(), location: { name: 'Pyrenees', label: 'Aragon and Catalonia Pyrenees, Spain' } };
        repository.findByItineraryIds.mockResolvedValue([
            { ...SPANISH_TRIP, locationName: 'Pirineo', locationLabel: 'Pirineo de Aragón y Cataluña, España' },
        ]);

        const [translated] = await service.translateItineraries([pyrenees], 'es', VISITOR);

        expect(translated.location).toEqual({ name: 'Pirineo', label: 'Pirineo de Aragón y Cataluña, España' });
    });

    it('leaves a trip without a translation as it was written', async () => {
        repository.findByItineraryIds.mockResolvedValue([]);

        const [untouched] = await service.translateItineraries([trip()], 'es', VISITOR);

        expect(untouched.title).toBe('7 Days in Asturias by Van');
    });

    it('shows the owner the trip as they wrote it, so editing it never saves the translation', async () => {
        const own = await service.translateItinerary(trip(), 'es', OFFICIAL_ACCOUNT);

        expect(own.title).toBe('7 Days in Asturias by Van');
        expect(repository.findByItineraryIds).not.toHaveBeenCalled();
    });

    it('translates each stop, telling apart two nights at the same campsite', async () => {
        const translated = await service.translateItinerary(trip(), 'es', null);

        expect(translated.places.map((place) => place.description)).toEqual([
            'Día 4: unos 40 km.',
            'Día 5: unos 25 km.',
            'A short climb.',
        ]);
        expect(translated.places[0].name).toBe('Camping cerca de Aljezur');
    });

    describe('in a language the trip has no translation in', () => {
        const english = { itineraryId: 'trip-1', language: 'en', title: '7 Days in Asturias, in English', description: null, locationLabel: null };
        const englishStop = { placeId: 'castle', dayNumber: 5, orderIndex: 0, language: 'en', title: 'Aljezur Castle (en)', description: 'A short climb (en).' };

        it('shows the English translation when there is one', async () => {
            repository.findByItineraryIds.mockResolvedValue([english]);

            const [translated] = await service.translateItineraries([trip()], 'fr', VISITOR);

            expect(repository.findByItineraryIds).toHaveBeenCalledWith(['trip-1'], ['fr', 'en']);
            expect(translated.title).toBe('7 Days in Asturias, in English');
        });

        it('shows a trip in Spanish, not in English, to who reads in Catalan', async () => {
            repository.findByItineraryIds.mockResolvedValue([english, SPANISH_TRIP]);

            const [translated] = await service.translateItineraries([trip()], 'ca', VISITOR);

            expect(translated.title).toBe('7 días por Asturias en furgo');
        });

        it('shows the trip as written when there is no English one either', async () => {
            repository.findByItineraryIds.mockResolvedValue([]);
            repository.findPlacesByItineraryId.mockResolvedValue([]);

            const translated = await service.translateItinerary(trip(), 'fr', VISITOR);

            expect(translated.title).toBe('7 Days in Asturias by Van');
            expect(translated.places[0].name).toBe('Campsite near Aljezur');
        });

        it('prefers the language asked for over English when it has both', async () => {
            repository.findByItineraryIds.mockResolvedValue([english, SPANISH_TRIP]);

            const [translated] = await service.translateItineraries([trip()], 'es', VISITOR);

            expect(translated.title).toBe('7 días por Asturias en furgo');
        });

        it('keeps the whole trip in one language, not a stop in each', async () => {
            repository.findPlacesByItineraryId.mockResolvedValue([...SPANISH_STOPS, englishStop]);

            const translated = await service.translateItinerary(trip(), 'es', VISITOR);

            expect(translated.places.map((place) => place.name)).toEqual([
                'Camping cerca de Aljezur', 'Camping cerca de Aljezur', 'Aljezur Castle',
            ]);
        });
    });

    // Regression-in-waiting: deployed before the migration, every trip page failed with a 500.
    it('shows the trips as written when the translations cannot be read', async () => {
        repository.findByItineraryIds.mockRejectedValue(new Error('relation "itinerary_translations" does not exist'));

        const [list] = await service.translateItineraries([trip()], 'es', VISITOR);
        const single = await service.translateItinerary(trip(), 'es', VISITOR);

        expect(list.title).toBe('7 Days in Asturias by Van');
        expect(single.places[0].name).toBe('Campsite near Aljezur');
    });

    it('forgets the translation of a trip whose text changed', async () => {
        await service.forgetTripTranslation('trip-1');

        expect(repository.deleteByItineraryId).toHaveBeenCalledWith('trip-1');
    });

    it('forgets only the stops whose text changed, and nothing when none did', async () => {
        repository.deleteStopsByPlaceIds = vi.fn();

        await service.forgetStopTranslations('trip-1', []);
        await service.forgetStopTranslations('trip-1', ['castle']);

        expect(repository.deleteStopsByPlaceIds).toHaveBeenCalledTimes(1);
        expect(repository.deleteStopsByPlaceIds).toHaveBeenCalledWith('trip-1', ['castle']);
    });
});
