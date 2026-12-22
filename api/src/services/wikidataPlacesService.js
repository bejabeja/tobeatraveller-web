import { straightLineKm } from '../utils/dayDrivingDistance.js';
import { coordinatesOf, wikidataEntriesNamed } from './wikimediaClient.js';

// As far as the map looks for a place the model named, around where the model put it.
const PLACE_SEARCH_RADIUS_KM = 40;
const DEFAULT_LANGUAGE = 'en';

// The map's geocoder knows towns and businesses, but not many trails or lakes ("Ruta del Cares",
// "Lagos de Enol"): the well-known ones are on Wikidata, with where they are. A place the model
// invented is not.
export class WikidataPlacesService {
    async findPlaceNear({ name, lat, lon, radiusKm = PLACE_SEARCH_RADIUS_KM, language = DEFAULT_LANGUAGE }) {
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;

        const entries = await wikidataEntriesNamed(name, language);
        for (const entry of entries) {
            const coordinates = coordinatesOf(entry);
            if (coordinates && straightLineKm({ latitude: lat, longitude: lon }, coordinates) <= radiusKm) {
                return { lat: coordinates.latitude, lon: coordinates.longitude };
            }
        }
        return null;
    }
}
