import Groq from 'groq-sdk';
import { DEFAULT_PACE, PLACES_PER_DAY_BY_PACE } from '../utils/aiGenerationPaces.js';
import { extractJsonObject } from '../utils/extractJson.js';
import { PLACE_CATEGORIES, RETIRED_PLACE_CATEGORIES } from '../utils/schemasValidation.js';

// The model writes in English unless told otherwise.
const GENERATED_LANGUAGES = {
    es: { name: 'Spanish', dayDistanceExample: 'Día 2: unos 80 km.' },
    fr: { name: 'French', dayDistanceExample: 'Jour 2 : environ 80 km.' },
    it: { name: 'Italian', dayDistanceExample: 'Giorno 2: circa 80 km.' },
    de: { name: 'German', dayDistanceExample: 'Tag 2: etwa 80 km.' },
};
const ENGLISH_DAY_DISTANCE_EXAMPLE = 'Day 2: about 80 km.';
const MAX_DRIVING_KM_PER_DAY = 200;
const DEFAULT_BUDGET_CURRENCY = 'EUR';
const PLACE_CATEGORIES_FOR_AI = PLACE_CATEGORIES.filter((category) => !RETIRED_PLACE_CATEGORIES.includes(category));

// Budget max_tokens to the actual number of places requested instead of a flat cap:
// a long trip on an intense pace can ask for well over what a fixed 4000-token budget
// covers, silently truncating the JSON mid-object and failing with a confusing
// "AI returned invalid JSON" error that gives no hint it was a length problem.
const TOKENS_PER_PLACE = 150;
const BASE_PROMPT_OVERHEAD_TOKENS = 300;
// The model's reasoning counts against max_tokens too: about 1,150 tokens on a 7-day route.
const REASONING_TOKENS_ALLOWANCE = 1500;
const MAX_TOKENS_CEILING = 8000;
const CUT_SHORT_FINISH_REASON = 'length';

export class AIService {
  constructor() {
    this.client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }

  async generateTextPrompt(destination, totalDays, context = {}) {
    const { category, numberOfTravellers, budget, currency, intention, language, pace } = context;
    const placesPerDay = PLACES_PER_DAY_BY_PACE[pace] ?? PLACES_PER_DAY_BY_PACE[DEFAULT_PACE];
    // Cap the place count itself (not just max_tokens) on very long trips, so the
    // prompt's own "generate exactly N places" instruction never asks for more than the
    // token budget can hold; that mismatch is what silently truncates the JSON response.
    const maxPlaceCountForCeiling = Math.floor((MAX_TOKENS_CEILING - BASE_PROMPT_OVERHEAD_TOKENS - REASONING_TOKENS_ALLOWANCE) / TOKENS_PER_PLACE);
    const placeCount = Math.min(totalDays * placesPerDay, maxPlaceCountForCeiling);
    const maxTokens = BASE_PROMPT_OVERHEAD_TOKENS + REASONING_TOKENS_ALLOWANCE + placeCount * TOKENS_PER_PLACE;
    const placesPerDayForPrompt = totalDays > 0 ? Math.max(1, Math.round(placeCount / totalDays)) : placesPerDay;

    const contextLines = [
      category && category !== 'other' ? `- Trip style: ${category}` : null,
      numberOfTravellers ? `- Travelers: ${numberOfTravellers}` : null,
      budget && currency ? `- Budget: ${budget} ${currency} total` : null,
    ].filter(Boolean).join('\n');

    const intentionBlock = intention?.trim() ? `
TRAVELER'S SPECIFIC WISHES: THIS IS YOUR PRIMARY DIRECTIVE:
"${intention.trim()}"

You MUST:
1. If the traveler mentioned specific places, landmarks, or activities, include them EXACTLY (e.g. "Santa Claus Village" → include it; "snowmobile" → include a snowmobile activity; "ferry to Mallorca" → include the ferry as a transport step).
2. Build the remaining places around those specific requests.
3. Never substitute or ignore what the traveler explicitly asked for.
` : '';

    // A browser can say "es-ES"; the language is what comes before the region.
    const generatedLanguage = GENERATED_LANGUAGES[language?.split('-')[0]];
    const languageInstruction = generatedLanguage
      ? `\nGenerate ALL text fields (title, description, label) in ${generatedLanguage.name}.`
      : '';
    const dayDistanceExample = generatedLanguage?.dayDistanceExample ?? ENGLISH_DAY_DISTANCE_EXAMPLE;
    const budgetCurrency = currency || DEFAULT_BUDGET_CURRENCY;
    const travelersForBudget = numberOfTravellers || 1;

    const systemPrompt = `You are an expert planner of road trips by camper van and motorhome, creating highly personalized routes.
Your most important job is to read the traveler's specific wishes and satisfy them directly.
Output ONLY valid raw JSON. No markdown, no explanation, no extra text.`;

    const userPrompt = `Create a ${totalDays}-day route by camper van or motorhome for ${destination}.
${intentionBlock}
${contextLines ? `Trip context:\n${contextLines}` : ''}
${languageInstruction}

Generate exactly ${placeCount} places total: ${placesPerDayForPrompt} per day, days 1 to ${totalDays}.

Plan it as a road trip by stages:
- The travelers already travel in their own camper van or motorhome and arrive at the start of the route driving it. Never start the route at an airport, a train station, a ferry port or a van rental, unless the traveler asked for it. Day 1 starts at the first place worth visiting.
- First draw the whole route as one line on the map, a loop or one way, then cut it into days in that order, so the route never zigzags or backtracks.
- List the places in the order they are visited. Each day starts a short drive from the campsite where the day before ended, and the drive in a day, counted from that campsite, stays under about ${MAX_DRIVING_KM_PER_DAY} km.
- The last place of every day is where to sleep: a real campsite or motorhome area near the day's last stop, with the category "camping".
- The description of that last place starts with the day's driving distance, as in "${dayDistanceExample}", and says what the area offers to sleep, without its name: it is checked on a map and may be swapped for the nearest real one.
- Use only real, well-known places that exist where you put them, with their real coordinates. Never invent a place or move one from another region.

Each place must be a JSON object with:
- title: name of the place or activity (string)
- description: 1-2 engaging sentences (string)
- label: very short label, max 3 words (string)
- latitude: real decimal coordinate (number)
- longitude: real decimal coordinate (number)
- category: exactly one of [${PLACE_CATEGORIES_FOR_AI.join(', ')}]
- dayNumber: which day, 1 to ${totalDays} (number)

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
