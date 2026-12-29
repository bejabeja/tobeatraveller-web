import { straightLineKm } from '../utils/dayDrivingDistance.js';
import { claimValue, coordinatesOf, wikidataEntriesNamed, wikimediaGet } from './wikimediaClient.js';

const COMMONS_API_URL = 'https://commons.wikimedia.org/w/api.php';
const wikipediaApiUrl = (language) => `https://${language}.wikipedia.org/w/api.php`;
const IMAGE_PROPERTY = 'P18';
// A place with the destination's name farther than this is another place (Sagres the beer, a
// town with the same name in another country).
const MAX_KM_FROM_THE_TRIP = 300;
// One of the sizes Wikimedia keeps ready: any other is rounded up to the next, much heavier.
const COVER_WIDTH_PX = 1280;
const FALLBACK_WIKIPEDIA_LANGUAGE = 'en';
// A map, a flag or a coat of arms is drawn, not photographed: a region's main image is often one.
const DRAWING = /\.svg$/i;
// What Commons gives instead of a name when the file does not say who took it.
const NO_AUTHOR_GIVEN = /^No machine-readable author/i;

const withoutHtml = (text) => (text ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

const withoutTracking = (url) => {
    const clean = new URL(url);
    clean.search = '';
    return clean.toString();
};

export class DestinationPhotoService {
    // A free photo of the destination, with who took it and under which licence, as that
    // licence asks; null when none is found near the trip.
    async findPhotoOf({ name, lat, lon, language = FALLBACK_WIKIPEDIA_LANGUAGE }) {
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;

        const entries = await wikidataEntriesNamed(name, language);
        const place = entries.find((entry) => {
            const coordinates = coordinatesOf(entry);
            return coordinates && straightLineKm({ latitude: lat, longitude: lon }, coordinates) <= MAX_KM_FROM_THE_TRIP;
        });
        if (!place) return null;

        const fileName = await this._photoFileOf(place, language);
        return fileName ? this._withCredit(fileName) : null;
    }

    // The place's own image first; a region's is often its map, and then its Wikipedia article's.
    async _photoFileOf(place, language) {
        const ownImage = claimValue(place, IMAGE_PROPERTY);
        if (ownImage && !DRAWING.test(ownImage)) return ownImage;

        const wikipediaLanguage = place.sitelinks?.[`${language}wiki`] ? language : FALLBACK_WIKIPEDIA_LANGUAGE;
        const article = place.sitelinks?.[`${wikipediaLanguage}wiki`]?.title;
        if (!article) return null;
        const { query } = await wikimediaGet(wikipediaApiUrl(wikipediaLanguage), {
            action: 'query', titles: article, prop: 'pageimages', piprop: 'name', pilicense: 'free',
        });
        const pageImage = Object.values(query?.pages ?? {})[0]?.pageimage;
        return pageImage && !DRAWING.test(pageImage) ? pageImage : null;
    }

    async _withCredit(fileName) {
        const { query } = await wikimediaGet(COMMONS_API_URL, {
            action: 'query', titles: `File:${fileName}`, prop: 'imageinfo',
            iiprop: 'url|extmetadata', iiurlwidth: String(COVER_WIDTH_PX), iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
        });
        const imageInfo = Object.values(query?.pages ?? {})[0]?.imageinfo?.[0];
        const license = withoutHtml(imageInfo?.extmetadata?.LicenseShortName?.value);
        if (!imageInfo?.thumburl || !license) return null;
        const author = withoutHtml(imageInfo.extmetadata?.Artist?.value);
        return {
            url: withoutTracking(imageInfo.thumburl),
            credit: {
                author: author && !NO_AUTHOR_GIVEN.test(author) ? author : null,
                license,
                licenseUrl: imageInfo.extmetadata?.LicenseUrl?.value ?? null,
                sourceUrl: imageInfo.descriptionurl,
            },
        };
    }
}
