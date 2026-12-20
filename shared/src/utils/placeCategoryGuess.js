// The kinds of place the map gives that say what the place is. Many places come with none, or with
// one about a shop inside (the Catedral de Burgos came as a ticket shop), so only these are trusted.
const MAP_CATEGORY_RULES = [
    { category: 'camping', prefixes: ['camping'] },
    { category: 'transport', prefixes: ['airport', 'public_transport.train', 'public_transport.ferry'] },
    { category: 'sport', prefixes: ['sport', 'ski'] },
    { category: 'beach', prefixes: ['beach'] },
    { category: 'monument', prefixes: ['heritage', 'tourism.sights', 'entertainment.museum', 'building.historic'] },
    { category: 'nature', prefixes: ['natural', 'national_park', 'tourism.attraction.viewpoint'] },
    { category: 'park', prefixes: ['leisure.park'] },
    { category: 'accommodation', prefixes: ['accommodation'] },
];

// Words of the name, in the languages of the app, without accents. In this order: a national park
// is nature before it is a park, and a castle on a mountain is a monument.
const NAME_RULES = [
    { category: 'camping', words: ['camping', 'campsite', 'campground', 'camping-car', 'autocaravanas', 'autocaravana', 'campervan', 'stellplatz', 'wohnmobilstellplatz', 'campeggio', 'camper'] },
    { category: 'transport', words: ['aeropuerto', 'airport', 'aeroport', 'aeroporto', 'flughafen', 'estacion de tren', 'train station', 'gare', 'stazione', 'bahnhof', 'ferry', 'transbordador'] },
    { category: 'sport', words: ['esqui', 'ski', 'surf', 'escalada', 'climbing', 'golf', 'kayak', 'rafting'] },
    { category: 'beach', words: ['playa', 'beach', 'plage', 'spiaggia', 'strand', 'praia', 'cala'] },
    { category: 'monument', words: ['catedral', 'cathedral', 'cathedrale', 'cattedrale', 'castillo', 'castle', 'chateau', 'castello', 'burg', 'schloss', 'iglesia', 'church', 'eglise', 'chiesa', 'kirche', 'monasterio', 'monastery', 'abadia', 'abbey', 'abbaye', 'abbazia', 'basilica', 'alcazar', 'palacio', 'palace', 'palais', 'palazzo', 'museo', 'museum', 'musee', 'ruinas', 'ruins', 'acueducto', 'aqueduct', 'monumento', 'monument', 'torre', 'tower'] },
    { category: 'nature', words: ['parque nacional', 'parque natural', 'national park', 'nationalpark', 'parc national', 'parco nazionale', 'mirador', 'viewpoint', 'belvedere', 'aussichtspunkt', 'lago', 'lagos', 'lake', 'lac', 'laguna', 'cascada', 'waterfall', 'cascade', 'cascata', 'wasserfall', 'garganta', 'gorge', 'desfiladero', 'canon', 'canyon', 'cueva', 'cave', 'grotte', 'grotta', 'pico', 'picos', 'peak', 'monte', 'mount', 'sierra', 'montana', 'mountain', 'valle', 'valley', 'bosque', 'forest', 'foret'] },
    { category: 'park', words: ['parque', 'park', 'parc', 'parco', 'jardin', 'garden', 'giardino', 'garten'] },
    { category: 'island', words: ['isla', 'island', 'ile', 'isola', 'insel', 'illa'] },
    { category: 'accommodation', words: ['hotel', 'hostal', 'hostel', 'albergue', 'refugio'] },
];

const withoutAccents = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const fromMapCategory = (mapCategory) => {
    if (!mapCategory) return null;
    const categories = mapCategory.split(';');
    const rule = MAP_CATEGORY_RULES.find(({ prefixes }) => categories.some((one) => (
        prefixes.some((prefix) => one === prefix || one.startsWith(`${prefix}.`))
    )));
    return rule?.category ?? null;
};

const fromName = (name) => {
    if (!name) return null;
    const padded = ` ${withoutAccents(name).replace(/[^a-z0-9-]+/g, ' ').trim()} `;
    const rule = NAME_RULES.find(({ words }) => words.some((word) => padded.includes(` ${word} `)));
    return rule?.category ?? null;
};

// What kind of place it is, to give its stop the right icon, or null when it cannot be told.
export const guessPlaceCategory = ({ name, mapCategory } = {}) => fromMapCategory(mapCategory) ?? fromName(name);
