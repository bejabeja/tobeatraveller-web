import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../errors/NotFoundError.js';
import { ItineraryRoadsService } from '../../services/itineraryRoadsService.js';

const SEVILLA = { latitude: '37.39', longitude: '-5.99' };
const RONDA = { latitude: '36.74', longitude: '-5.16' };
const MALAGA = { latitude: '36.72', longitude: '-4.42' };
const NOWHERE = { latitude: '0', longitude: '0' };
const TO_RONDA = [[37.39, -5.99], [36.74, -5.16]];
const TO_MALAGA = [[36.74, -5.16], [36.72, -4.42]];

describe('ItineraryRoadsService.getRoads()', () => {
    let itineraryRepository, placesRepository, blocksRepository, roadsRepository, geoapifyService, service;
    beforeEach(() => {
        itineraryRepository = { findById: vi.fn().mockResolvedValue({ id: 't1', userId: 'u1', isPublic: true }) };
        placesRepository = { getPlacesByItineraryId: vi.fn().mockResolvedValue([SEVILLA, RONDA, MALAGA]) };
        blocksRepository = { isBlockedEitherWay: vi.fn().mockResolvedValue(false) };
        roadsRepository = { findByItineraryId: vi.fn().mockResolvedValue(null), save: vi.fn().mockResolvedValue() };
        geoapifyService = { roadPaths: vi.fn().mockResolvedValue([TO_RONDA, TO_MALAGA]) };
        service = new ItineraryRoadsService(itineraryRepository, placesRepository, blocksRepository, roadsRepository, geoapifyService);
    });

    it('gives the road that arrives at each place, none to the first', async () => {
        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, TO_MALAGA]);
    });

    it('asks once for the same stops, and again when they change', async () => {
        await service.getRoads('t1');
        roadsRepository.findByItineraryId.mockResolvedValue({ ...roadsRepository.save.mock.calls[0][1], updatedAt: new Date() });

        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, TO_MALAGA]);
        expect(geoapifyService.roadPaths).toHaveBeenCalledTimes(1);

        placesRepository.getPlacesByItineraryId.mockResolvedValue([SEVILLA, MALAGA]);
        await service.getRoads('t1');
        expect(geoapifyService.roadPaths).toHaveBeenCalledTimes(2);
    });

    it('goes on from the last stop that is on the map, and asks nothing for a second night at the same one', async () => {
        placesRepository.getPlacesByItineraryId.mockResolvedValue([SEVILLA, NOWHERE, RONDA, RONDA]);
        geoapifyService.roadPaths.mockResolvedValue([TO_RONDA]);

        expect(await service.getRoads('t1')).toEqual([null, null, TO_RONDA, null]);
        expect(geoapifyService.roadPaths).toHaveBeenCalledWith([[{ lat: 37.39, lon: -5.99 }, { lat: 36.74, lon: -5.16 }]]);
    });

    // Regression: one road that failed threw away the others, and all were asked again on every visit.
    it('keeps the roads that came, and asks later only for the one that failed', async () => {
        geoapifyService.roadPaths.mockResolvedValue([TO_RONDA, undefined]);
        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, null]);
        const kept = roadsRepository.save.mock.calls[0][1];

        roadsRepository.findByItineraryId.mockResolvedValue({ ...kept, updatedAt: new Date() });
        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, null]);
        expect(geoapifyService.roadPaths).toHaveBeenCalledTimes(1);

        const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
        roadsRepository.findByItineraryId.mockResolvedValue({ ...kept, updatedAt: twoHoursAgo });
        geoapifyService.roadPaths.mockResolvedValue([TO_MALAGA]);
        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, TO_MALAGA]);
        expect(geoapifyService.roadPaths).toHaveBeenLastCalledWith([[{ lat: 36.74, lon: -5.16 }, { lat: 36.72, lon: -4.42 }]]);
        expect(roadsRepository.save.mock.lastCall[1].pending).toEqual([]);
    });

    it('gives the roads even when they cannot be kept', async () => {
        roadsRepository.save.mockRejectedValue(new Error('the trip was just deleted'));

        expect(await service.getRoads('t1')).toEqual([null, TO_RONDA, TO_MALAGA]);
    });

    it('does not say where a private trip goes to anybody else', async () => {
        itineraryRepository.findById.mockResolvedValue({ id: 't1', userId: 'u1', isPublic: false });

        await expect(service.getRoads('t1', 'u2')).rejects.toThrow(NotFoundError);
        await expect(service.getRoads('t1', 'u1')).resolves.toHaveLength(3);
    });
});
