import Groq from 'groq-sdk';
import { DEFAULT_PACE, VISITS_PER_DAY_BY_PACE } from '../utils/aiGenerationPaces.js';
import { extractJsonObject } from '../utils/extractJson.js';
import { PLACE_CATEGORIES, RETIRED_PLACE_CATEGORIES } from '../utils/schemasValidation.js';

// The model writes in English unless told otherwise.
const GENERATED_LANGUAGE_NAMES = { es: 'Spanish', ca: 'Catalan', fr: 'French', it: 'Italian', de: 'German' };
const MAX_DRIVING_KM_PER_DAY = 200;
// A weekend is spent around the destination, not driving away from it.
const SHORT_TRIP_MAX_DAYS = 3;
const SHORT_TRIP_AREA_KM = 50;
const DEFAULT_BUDGET_CURRENCY = 'EUR';
const PLACE_CATEGORIES_FOR_AI = PLACE_CATEGORIES.filter((category) => !RETIRED_PLACE_CATEGORIES.includes(category));

// Budget max_tokens to the actual number of places requested instead of a flat cap:
// a long trip on an intense pace can ask for well over what a fixed 4000-token budget
// covers, silently truncating the JSON mid-object and failing with a confusing
// "AI returned invalid JSON" error that gives no hint it was a length problem.
// Measured on five routes: from 80 to 100 tokens a place.
const TOKENS_PER_PLACE = 110;
const BASE_PROMPT_OVERHEAD_TOKENS = 300;
// The model's reasoning counts against max_tokens too: about 1,150 tokens on a 7-day route.
const REASONING_TOKENS_ALLOWANCE = 1500;
const MAX_TOKENS_CEILING = 8000;
const CUT_SHORT_FINISH_REASON = 'length';
// Enough to tell one place from another nearby, and short: every place costs tokens.
const COORDINATE_DECIMALS = 3;
const coordinatesForTheAI = ({ lat, lon }) => `(${lat.toFixed(COORDINATE_DECIMALS)}, ${lon.toFixed(COORDINATE_DECIMALS)})`;

const lineForTheAI = ({ name, kind, lat, lon }) => `- ${name} ${coordinatesForTheAI({ lat, lon })}${kind ? `: ${kind}` : ''}`;

const localProducersBlockOf = (localProducers) => {
  if (localProducers.length === 0) return '';
  return `
Real local producers on the map around the destination (cheese, wine, beer, crafts), with what each one is and where it is:
${localProducers.map(lineForTheAI).join('\n')}
To include a local producer, take it from this list with its exact name and coordinates and the category "local_tip", and describe in a full sentence only what is made there, going by what the list says it is. Never invent a shop, farm, cheese dairy, winery or restaurant that is not in it. Include producers only as often as the wishes need: a wish for cheese is one or two cheese dairies on the route, not one every day, and with no wish for local food or drink at most one in the whole route.
`;
};

// Given the list with no number, a 14-day Asturias route was 14 beaches and 8 lighthouses, without Covadonga.
// Told a number, it still took 17: with no wishes, the list itself has no more than that, spread
// over the whole of it as it comes with the lighthouses first.
const SEASIDE_SHARE_OF_VISITS = 1 / 4;
const mostSeasidePlaces = (visitCount) => Math.ceil(visitCount * SEASIDE_SHARE_OF_VISITS);
const someOf = (list, count) => (list.length <= count ? list : Array.from({ length: count }, (_, index) => list[Math.floor((index * list.length) / count)]));
const seasidePlacesBlockOf = (seasidePlaces, visitCount) => (seasidePlaces.length === 0 ? '' : `
Real beaches, coves and lighthouses on the map around the destination, with where each one is and what it is:
${seasidePlaces.map(lineForTheAI).join('\n')}
To include a beach, a cove or a lighthouse of this area, take it from this list with its exact name and coordinates. Never invent one. A lighthouse has the category "monument". Unless the wishes ask for beaches or lighthouses, choose at most ${mostSeasidePlaces(visitCount)} of them for the whole route, spares included: the other places to visit are the best known towns, monuments, nature and walks of the area, also inland.
The list says nothing else about them: in the description of a beach or a cove say only what to do there (swim, walk along the shore, watch the sunset), never its size, sand, dunes, cliffs, waves, services, how busy it is or whether it is in a town.
`);

export class AIService {
  constructor() {
    this.client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  async generateTextPrompt(destination, totalDays, context = {}) {
    const { category, numberOfTravellers, budget, currency, intention, language, pace, destinationCoordinates, keepPlaces = [], localProducers = [], seasidePlaces = [] } = context;
    const visitsPerDay = VISITS_PER_DAY_BY_PACE[pace] ?? VISITS_PER_DAY_BY_PACE[DEFAULT_PACE];
    // Cap the place count itself (not just max_tokens) on very long trips, so the
    // prompt's own "generate exactly N places" instruction never asks for more than the
    // token budget can hold; that mismatch is what silently truncates the JSON response.
    const maxPlaceCountForCeiling = Math.floor((MAX_TOKENS_CEILING - BASE_PROMPT_OVERHEAD_TOKENS - REASONING_TOKENS_ALLOWANCE) / TOKENS_PER_PLACE);
    // Every day needs its place to sleep, on top of its visits and whatever the traveler already picked.
    // On a trip too long for all of them, half of the places are still visits.
    const nightCount = Math.min(totalDays, Math.floor(maxPlaceCountForCeiling / 2));
    const visitCountForCeiling = Math.min(totalDays * visitsPerDay, maxPlaceCountForCeiling - nightCount);
    const visitCount = Math.max(0, visitCountForCeiling - keepPlaces.length);
    const placeCount = visitCount + nightCount;
    // One spare a day, only when the token budget still holds one for every day.
    const withSpares = totalDays > 0 && placeCount + totalDays <= maxPlaceCountForCeiling;
    const maxTokens = BASE_PROMPT_OVERHEAD_TOKENS + REASONING_TOKENS_ALLOWANCE + (placeCount + (withSpares ? totalDays : 0)) * TOKENS_PER_PLACE;
    const visitsPerDayForPrompt = visitCount > 0 ? Math.max(1, Math.round(visitCount / totalDays)) : 0;
    const sparesLine = withSpares ? `
On top of those ${placeCount}, add one spare a day, ${placeCount + totalDays} places in all: a real place to visit on that day's way, with "spare": true, listed right before that day's place to sleep. Each day still has its ${visitsPerDayForPrompt} places to visit without counting its spare. It is shown only if one of that day's other places cannot be found on the map, so it must be a different place from every other one of the route.` : '';

    const contextLines = [
      category && category !== 'other' ? `- Trip style: ${category}` : null,
      numberOfTravellers ? `- Travelers: ${numberOfTravellers}` : null,
      budget && currency ? `- Budget: ${budget} ${currency} total` : null,
    ].filter(Boolean).join('\n');

    const seasidePlacesOffered = intention?.trim() ? seasidePlaces : someOf(seasidePlaces, mostSeasidePlaces(visitCount));

    const intentionBlock = intention?.trim() ? `
TRAVELER'S SPECIFIC WISHES: THIS IS YOUR PRIMARY DIRECTIVE:
"${intention.trim()}"

You MUST:
1. If the traveler mentioned specific places, landmarks, or activities, include them EXACTLY (e.g. "Santa Claus Village" → include it; "snowmobile" → include a snowmobile activity; "ferry to Mallorca" → include the ferry as a transport step).
2. Build the remaining places around those specific requests.
3. Never substitute or ignore what the traveler explicitly asked for.
4. Respect every limit in the wishes, not only the places named: if they ask for short walks, easy days or quiet nights, never include a long or hard hike, a summit or a busy spot that goes against it.
5. When they ask for a kind of place (lighthouses, coves, castles), include only places that really are one, and call a place that kind only if it is: a watchtower is not a lighthouse. Fewer of them is better than one that is not.
` : '';

    const keptPlacesBlock = keepPlaces.length > 0 ? `
The traveler already picked these places, on these days, and keeps them:
${keepPlaces.map(({ name, dayNumber }) => `- Day ${dayNumber}: ${name}`).join('\n')}
Do not include them again. Plan the other places of each day around them, so the route passes by each one on its day.
` : '';

    // A browser can say "es-ES"; the language is what comes before the region.
    const generatedLanguageName = GENERATED_LANGUAGE_NAMES[language?.split('-')[0]];
    const languageInstruction = generatedLanguageName
      ? `\nGenerate ALL text fields (title, description, label) in ${generatedLanguageName}.`
      : '';
    const keepAroundIt = totalDays <= SHORT_TRIP_MAX_DAYS ? ` Keep every place within about ${SHORT_TRIP_AREA_KM} km of it.` : '';
    const whereTheDestinationIs = destinationCoordinates
      ? `\n${destination} is on the map at ${destinationCoordinates.lat}, ${destinationCoordinates.lon}.${keepAroundIt}`
      : '';
    const budgetCurrency = currency || DEFAULT_BUDGET_CURRENCY;
    const travelersForBudget = numberOfTravellers || 1;

    const systemPrompt = `You are an expert planner of road trips by camper van and motorhome, creating highly personalized routes.
Your most important job is to read the traveler's specific wishes and satisfy them directly.
Output ONLY valid raw JSON. No markdown, no explanation, no extra text.`;

    const userPrompt = `Create a ${totalDays}-day route by camper van or motorhome for ${destination}.${whereTheDestinationIs}
${intentionBlock}${keptPlacesBlock}${localProducersBlockOf(localProducers)}${seasidePlacesBlockOf(seasidePlacesOffered, visitCount)}
${contextLines ? `Trip context:\n${contextLines}` : ''}
${languageInstruction}

Generate exactly ${placeCount} places total, days 1 to ${totalDays}: ${visitCount} places to visit, ${visitsPerDayForPrompt} per day, and ${nightCount} places to sleep.${sparesLine}

Plan it as a road trip by stages:
- The travelers already travel in their own camper van or motorhome and arrive at the start of the route driving it. Never start the route at an airport, a train station, a ferry port or a van rental, unless the traveler asked for it. Day 1 starts at the first place worth visiting.
- First draw the whole route as one line on the map, one way: the travelers live in their van and have no home to drive back to, so never return to the start unless the traveler asks for a loop. Then cut it into days in that order, so the route never zigzags or backtracks.
- List the places in the order they are visited. Each day starts a short drive from the campsite where the day before ended, and the drive in a day, counted from that campsite, stays under about ${MAX_DRIVING_KM_PER_DAY} km.
- The last place of every day is where to sleep: a real campsite or motorhome area near the day's last visit, never back toward places already visited, with the category "camping".
- For that last place, leave its description empty (""): it is swapped on a map for the nearest real campsite, and the app writes the day's km itself.
- Sleep at a different campsite or motorhome area each night, moving on along the route, unless the traveler asks to stay in one place.
- Use only real, well-known places that exist where you put them, with their real coordinates. Never invent a place or move one from another region. When you are not sure that a cove, a viewpoint or a trail exists with that name, choose a town, a beach or a monument that you are sure of instead.

Each place must be a JSON object with:
- title: the name of the place as it appears on a map (string): "Ruta del Cares", never a sentence like "Start of the Ruta del Cares at Poncebos"
- description: 1-2 engaging sentences (string), stating only what you are sure of about that place: what it is and what to do there, no distances, no "the biggest" or "the most", nothing about parking or how easy it is to get there with a van, and no beach, view or town it is near unless it really is. Several places can share a name (there is a Playa de la Concha in San Sebastián and another in Suances): describe the one in this town, and if you know little about it, say only what kind of place it is. If the place or the road to it has access limits a van must know (closed to private vehicles in high season with a shuttle bus instead, a permit, a height or weight limit), say so in its description.
- label: very short label, max 3 words (string)
- town: the town or village the place is in or next to, as it appears on a map (string): "Águilas" for the "Faro de Águilas"
- otherNames: up to 2 other names the same place goes by on maps, [] if none (array of strings): ["Garganta del Cares"] for the "Desfiladero del Cares"
- latitude: real decimal coordinate (number)
- longitude: real decimal coordinate (number)
- category: exactly one of [${PLACE_CATEGORIES_FOR_AI.join(', ')}]
- dayNumber: which day, 1 to ${totalDays} (number)${withSpares ? '\n- spare: true only for the spare of a day (boolean)' : ''}

Also estimate what the whole trip costs: a realistic total in ${budgetCurrency} for all ${travelersForBudget} traveler(s) and all ${totalDays} days, adding up the fuel for the km driven, the campsites or motorhome areas, food, tolls and the paid activities you included.

Output ONLY this JSON structure:
{
  "destination": "${destination}",
  "totalDays": ${totalDays},
  "estimatedBudget": <that total, a plain number without currency>,
  "places": [ ... ]
}`;

    try {
      const response = await this.client.chat.completions.create({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt },
        ],
        temperature: 0.4,
        max_tokens: maxTokens,
        reasoning_effort: 'low',
      });

      // Cut short, the text still holds whole objects (its first places), and one of them
      // would be taken for the route.
      if (response.choices[0]?.finish_reason === CUT_SHORT_FINISH_REASON) {
        throw new Error('AI response was cut short at the token limit');
      }
      const text = response.choices[0]?.message?.content;
      const json = extractJsonObject(text);
      if (!json) throw new Error('No valid JSON found in response');
      return json;
    } catch (error) {
      // error propagates to errorHandler, no need to log here
      throw error;
    }
  }
}
