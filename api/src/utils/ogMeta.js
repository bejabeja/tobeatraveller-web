import { optimizedCloudinaryUrl } from './cloudinaryUrl.js';
import { countryFlag } from './countryCodes.js';

const DESCRIPTION_MAX_LENGTH = 160;
const OG_IMAGE_WIDTH = 1200;
const OG_MAX_PASSPORT_FLAGS = 10;

const defaultImageUrl = (appUrl) => `${appUrl}/images/share-default.jpg`;

// Preview bots only fetch an image from the web: the inline placeholder of a trip without
// its own photo (a data: URL) shows no picture at all.
const isWebImageUrl = (url) => typeof url === 'string' && /^https?:\/\//.test(url);

// Link-preview bots (WhatsApp, Instagram) don't say which language they want: the previews are in
// Spanish, the language of most people the app is for. The same words as the web's index.html.
const APP_TITLE = 'ToBeATraveller: tu vida en ruta';
const APP_DESCRIPTION = 'Para la vida en furgo o autocaravana: apunta gasolina y gastos, ten la despensa al día, planea rutas con IA y comparte tus viajes con otros vanlifers.';

// For content that can't be shown (private or deleted): a preview of the app.
export const buildDefaultOgMeta = (appUrl) => ({
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    imageUrl: defaultImageUrl(appUrl),
});

export const buildItineraryOgMeta = (itinerary, appUrl) => {
    const title = itinerary.title || 'Viaje en ToBeATraveller';
    const days = itinerary.tripTotalDays;
    const description = itinerary.description
        ? itinerary.description.slice(0, DESCRIPTION_MAX_LENGTH)
        : `Un viaje de ${days} ${days === 1 ? 'día' : 'días'} a ${itinerary.location?.name || 'un destino increíble'}`;
    const imageUrl = isWebImageUrl(itinerary.photoUrl)
        ? optimizedCloudinaryUrl(itinerary.photoUrl, { width: OG_IMAGE_WIDTH })
        : defaultImageUrl(appUrl);

    return { title, description, imageUrl };
};

export const buildUserOgMeta = (user, appUrl) => {
    const title = `@${user.username}`;
    const description = user.bio || user.about || `Los viajes de ${user.username} en ToBeATraveller`;
    const imageUrl = optimizedCloudinaryUrl(user.avatarUrl, { width: OG_IMAGE_WIDTH }) || defaultImageUrl(appUrl);

    return { title, description, imageUrl };
};

// Built from the public passport only (what any visitor sees).
export const buildPassportOgMeta = (passport, appUrl) => {
    const { owner, countries } = passport;
    const countryCount = countries.length;
    const title = countryCount > 0
        ? `Pasaporte viajero de @${owner.username}: ${countryCount} ${countryCount === 1 ? 'país' : 'países'}`
        : `Pasaporte viajero de @${owner.username}`;

    const flags = countries.slice(0, OG_MAX_PASSPORT_FLAGS).map(country => countryFlag(country.code)).join(' ');
    const hiddenCount = countryCount - OG_MAX_PASSPORT_FLAGS;
    const flagLine = hiddenCount > 0 ? `${flags} +${hiddenCount}` : flags;
    const pitch = 'Consigue un sello por cada país que visitas en ToBeATraveller.';
    const description = (flagLine ? `${flagLine} ${pitch}` : pitch).slice(0, DESCRIPTION_MAX_LENGTH);

    return { title, description, imageUrl: defaultImageUrl(appUrl) };
};
