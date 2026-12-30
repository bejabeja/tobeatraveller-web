import { createHash } from 'node:crypto';
import { assertNotBlockedWith } from '../utils/blockAccess.js';
import { straightLineKm } from '../utils/dayDrivingDistance.js';
import { assertItineraryVisible } from '../utils/itineraryAccess.js';
import { logger } from '../utils/logger.js';

// Two nights at one campsite, or a walk through a town: nothing to drive.
const SAME_SPOT_KM = 0.1;
// What failed is not asked on every visit: each question counts for the daily limit of the service.
const ASK_AGAIN_AFTER_MS = 60 * 60 * 1000;

const isTimeToAskAgain = ({ pending, updatedAt }) => pending.length > 0 && Date.now() - new Date(updatedAt).getTime() > ASK_AGAIN_AFTER_MS;

// A stop typed by hand, not chosen from the list, is saved at 0,0: nowhere, as the maps take it.
const locationOf = ({ latitude, longitude }) => {
    const location = { latitude: Number(latitude), longitude: Number(longitude) };
    return location.latitude && location.longitude ? location : null;
};

const keyOf = (locations) => createHash('sha256')
    .update(locations.map((location) => (location ? `${location.latitude},${location.longitude}` : '')).join('|'))
    .digest('hex');

// Each drive of the trip, with the position of the place it arrives at.
const drivesBetween = (locations) => {
    const drives = [];
    let previous = null;
    locations.forEach((location, index) => {
        if (!location) return;
        if (previous && straightLineKm(previous, location) > SAME_SPOT_KM) drives.push({ index, from: previous, to: location });
        previous = location;
    });
    return drives;
};

const toWaypoint = ({ latitude, longitude }) => ({ lat: latitude, lon: longitude });

export class ItineraryRoadsService {
    constructor(itineraryRepository, placesRepository, blocksRepository, itineraryRoadsRepository, geoapifyService) {
        this.itineraryRepository = itineraryRepository;
        this.placesRepository = placesRepository;
        this.blocksRepository = blocksRepository;
        this.itineraryRoadsRepository = itineraryRoadsRepository;
        this.geoapifyService = geoapifyService;
    }

    // For each place of the trip, in order, the road that arrives at it as [lat, lon] points, or null.
    async getRoads(itineraryId, requestingUserId) {
        const itinerary = await this.itineraryRepository.findById(itineraryId);
        assertItineraryVisible(itinerary, requestingUserId);
        await assertNotBlockedWith(this.blocksRepository, requestingUserId, itinerary.userId, 'Itinerary not found');

        const places = await this.placesRepository.getPlacesByItineraryId(itineraryId);
        const locations = places.map(locationOf);
        const drives = drivesBetween(locations);
        const noRoads = places.map(() => null);
        if (drives.length === 0) return noRoads;

        const stopsKey = keyOf(locations);
        const found = await this.itineraryRoadsRepository.findByItineraryId(itineraryId);
        const saved = found?.stopsKey === stopsKey ? found : null;
        if (saved && !isTimeToAskAgain(saved)) return saved.roads;

        const drivesToAsk = saved ? drives.filter(({ index }) => saved.pending.includes(index)) : drives;
        const paths = await this.geoapifyService.roadPaths(drivesToAsk.map(({ from, to }) => [toWaypoint(from), toWaypoint(to)]));
        const roads = [...(saved?.roads ?? noRoads)];
        const pending = [];
        drivesToAsk.forEach(({ index }, position) => {
            if (paths[position] === undefined) pending.push(index);
            else roads[index] = paths[position];
        });
        // The map has its roads all the same: they are asked again on the next visit.
        await this.itineraryRoadsRepository.save(itineraryId, { stopsKey, roads, pending })
            .catch((error) => logger.warn(`Could not keep the roads of trip ${itineraryId}: ${error.message}`));
        return roads;
    }
}
