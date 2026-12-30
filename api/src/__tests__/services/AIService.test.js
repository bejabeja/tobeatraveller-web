import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.GROQ_API_KEY ??= 'test-key';

const { AIService } = await import('../../services/AIService.js');
const { PLACE_CATEGORIES, RETIRED_PLACE_CATEGORIES } = await import('../../utils/schemasValidation.js');

const stubGroqResponse = (text) => ({
    choices: [{ message: { content: text } }],
});

describe('AIService.generateTextPrompt', () => {
    let service;

    beforeEach(() => {
        service = new AIService();
        service.client = { chat: { completions: { create: vi.fn() } } };
    });

    const capturePrompt = async (context, days = 3) => {
        service.client.chat.completions.create.mockResolvedValue(stubGroqResponse('{}'));
        await service.generateTextPrompt('Rome', days, context);
        return service.client.chat.completions.create.mock.calls.at(-1)[0].messages[1].content;
    };

    // Regression: the place to sleep counted as one of the 3 things to do a day the app promises.
    it('plans 3 visits per day by default, besides the place to sleep', async () => {
        const prompt = await capturePrompt({});
        expect(prompt).toContain('9 places to visit, 3 per day, and 3 places to sleep');
    });

    it('plans 2 visits per day for a relaxed pace', async () => {
        const prompt = await capturePrompt({ pace: 'relaxed' });
        expect(prompt).toContain('6 places to visit, 2 per day, and 3 places to sleep');
    });

    it('plans 4 visits per day for an intense pace', async () => {
        const prompt = await capturePrompt({ pace: 'intense' });
        expect(prompt).toContain('12 places to visit, 4 per day, and 3 places to sleep');
    });

    // Regression: with the app in Spanish the route came back in English.
    it('writes in the language of the app, also when it comes with a region (es-ES)', async () => {
        expect(await capturePrompt({ language: 'es' })).toContain('in Spanish');
        expect(await capturePrompt({ language: 'es-ES' })).toContain('in Spanish');
        expect(await capturePrompt({ language: 'ca' })).toContain('in Catalan');
    });

    // Regression: the route had no place to sleep, no km per day, and day 4 joined places more than 150 km apart.
    it('plans a route by van by stages: in driving order, a limited drive a day and where to sleep at the end of it', async () => {
        const prompt = await capturePrompt({});

        expect(prompt).toContain('never zigzags or backtracks');
        expect(prompt).toMatch(/drive in a day[^.]*stays under about \d+ km/);
        expect(prompt).toContain('The last place of every day is where to sleep');
        expect(prompt).toContain('leave its description empty');
    });

    // Regression: an Asturias route went east to Gulpiyuri on day 2 and drove back 100 km to sleep
    // at Lugones, next to where it started: the travelers live in the van, with no home to go back to.
    it('goes one way unless the traveler asks to come back, and sleeps near the last visit of each day', async () => {
        const prompt = await capturePrompt({});

        expect(prompt).toMatch(/one way[^.]*unless the traveler asks/);
        expect(prompt).not.toContain('a loop or one way');
        expect(prompt).toMatch(/where to sleep: a real campsite[^.]*near the day's last visit/);
    });

    // Regression: asked for "short walks, cheeses and quiet nights" in the Picos de Europa, the route
    // took them up the Naranjo de Bulnes.
    // Regression: asking the AI with places already in the plan threw them away for a whole new route.
    it('plans around the places the traveler already picked, on their days, without repeating them', async () => {
        const prompt = await capturePrompt({ keepPlaces: [{ name: 'Lagos de Covadonga', dayNumber: 2 }, { name: 'Ruta del Cares', dayNumber: 3 }] });

        expect(prompt).toMatch(/already picked these places/);
        expect(prompt).toContain('- Day 2: Lagos de Covadonga');
        expect(prompt).toContain('- Day 3: Ruta del Cares');
        expect(prompt).toMatch(/Do not include them again/);
    });

    it('asks only for the places still missing when some are already picked', async () => {
        const prompt = await capturePrompt({ keepPlaces: [{ name: 'Lagos de Covadonga', dayNumber: 2 }] });

        expect(prompt).toContain('8 places to visit');
    });

    it('keeps to every limit the traveler sets, not only to the places they name', async () => {
        const prompt = await capturePrompt({ intention: 'rutas a pie cortas, quesos y dormir tranquilo' });

        expect(prompt).toMatch(/Respect every limit in the wishes/);
    });

    // Regression: the same route slept twice at one campsite, and did not say the road up to the
    // Lagos de Covadonga closes to vans in high season.
    it('moves on to a new place to sleep each night, and warns of roads and places closed to a van', async () => {
        const prompt = await capturePrompt({});

        expect(prompt).toMatch(/different campsite or motorhome area each night[^.]*unless the traveler asks/);
        expect(prompt).toMatch(/access limits[^.]*say so in its description/);
    });

    // Regression: a weekend in Cabrales went to the Lagos de Somiedo, 100 km away, and "Cabrales"
    // alone does not say which one: the route is drawn around where the destination is.
    it('keeps a short trip around where the destination is on the map', async () => {
        const prompt = await capturePrompt({ destinationCoordinates: { lat: 43.3, lon: -4.82 } });

        expect(prompt).toContain('at 43.3, -4.82');
        expect(prompt).toMatch(/Keep every place within about \d+ km of it/);
    });

    it('lets a longer trip go further than the area around the destination', async () => {
        const prompt = await capturePrompt({ destinationCoordinates: { lat: 43.3, lon: -4.82 } }, 7);

        expect(prompt).toContain('at 43.3, -4.82');
        expect(prompt).not.toContain('Keep every place within');
    });

    // Regression: "Tramo del Ruta del Cares hasta Caín" is not a name the map can find, and the place was lost.
    it('asks for the name of each place as it is on the map, not a sentence', async () => {
        expect(await capturePrompt({})).toMatch(/title: the name of the place as it appears on a map/);
    });

    // Regression: asked for cheese in the Picos de Europa, the model proposed a "Quesería La Cabra"
    // and a "Quesería El Picos" that do not exist, while the map knows real ones nearby.
    it('gives the real local producers on the map to choose from, and forbids inventing one', async () => {
        const prompt = await capturePrompt({ localProducers: [{ name: 'Quesería Demués', lat: 43.31234, lon: -4.93456 }] });

        expect(prompt).toContain('- Quesería Demués (43.312, -4.935)');
        expect(prompt).toContain('Never invent a shop, farm, cheese dairy, winery or restaurant that is not in it');
    });

    it('leaves out the list of local producers when the map gave none', async () => {
        expect(await capturePrompt({ localProducers: [] })).not.toContain('Real local producers');
    });

    // The model knows which town a place is in better than its coordinates: the town is where it is looked for next.
    it('asks for the town each place is in', async () => {
        expect(await capturePrompt({})).toMatch(/town: the town or village the place is in or next to/);
    });

    // Regression: a route through the Picos with no wish for food had a cheese dairy or a winery every day.
    it('asks for at most one local producer when the wishes do not ask for food or drink', async () => {
        const prompt = await capturePrompt({ localProducers: [{ name: 'Quesería Demués', kind: 'cheese', lat: 43.32, lon: -4.99 }] });

        expect(prompt).toMatch(/with no wish for local food or drink at most one in the whole route/);
    });

    // Regression: invented coves near Cartagena were left out and left their days with a single visit.
    it('asks for one spare place a day', async () => {
        const prompt = await capturePrompt({});

        expect(prompt).toMatch(/add one spare a day, 15 places in all: a real place to visit on that day's way, with "spare": true/);
        expect(prompt).toContain('Each day still has its 3 places to visit without counting its spare');
    });

    it('asks for no spare when the token budget cannot hold one for every day', async () => {
        expect(await capturePrompt({}, 30)).not.toMatch(/spare/);
    });

    it('asks for the other names each place goes by on maps', async () => {
        expect(await capturePrompt({})).toMatch(/otherNames: up to 2 other names the same place goes by on maps/);
    });

    // Regression: asked for lighthouses near Cartagena, it called the Torre de los Caballos one.
    it('asks to call a place the kind the traveler wants only when it is one', async () => {
        expect(await capturePrompt({ intention: 'calas y faros' })).toMatch(/a watchtower is not a lighthouse/);
    });

    it('leaves out where the destination is when it is not known', async () => {
        expect(await capturePrompt({})).not.toContain('on the map at');
    });

    // Regression: descriptions placed a campsite "near Poo beach, with sea views" and an area "near the centre of Oviedo".
    it('asks to describe each place only with what is sure about it', async () => {
        expect(await capturePrompt({})).toMatch(/stating only what you are sure of about that place: [^.]*no distances/);
    });

    // Regression: a route for the Algarve started by flying into Faro and picking up a camper van,
    // for people who already live in theirs.
    it('takes the travelers to be on the road in their own van, not flying in to rent one', async () => {
        const prompt = await capturePrompt({});

        expect(prompt).toContain('already travel in their own camper van or motorhome');
        expect(prompt).toMatch(/Never start the route at an airport[^.]*unless the traveler asked for it/);
    });

    // Regression: a trip planned with AI was saved without a budget.
    it('asks for the total cost of the trip for every traveler, in the trip\'s currency or in euros', async () => {
        const prompt = await capturePrompt({ numberOfTravellers: 2, currency: 'GBP' });

        expect(prompt).toContain('"estimatedBudget"');
        expect(prompt).toContain('a realistic total in GBP for all 2 traveler(s) and all 3 days');
        expect(await capturePrompt({})).toContain('a realistic total in EUR for all 1 traveler(s)');
    });

    // Regression: a route in a van came back with "Flight" and "Vineyard" places.
    it('offers the place categories the app can save, without the ones retired for a route in a van', async () => {
        const prompt = await capturePrompt({});
        const [, categories] = prompt.match(/category: exactly one of \[([^\]]+)\]/);

        expect(categories.split(', ')).toEqual(PLACE_CATEGORIES.filter((category) => !RETIRED_PLACE_CATEGORIES.includes(category)));
        expect(categories).not.toContain('flight');
        expect(categories).not.toContain('vineyard');
    });

    it('falls back to the normal pace for an unrecognized value', async () => {
        const prompt = await capturePrompt({ pace: 'ludicrous-speed' });
        expect(prompt).toContain('9 places to visit, 3 per day, and 3 places to sleep');
    });

    // Regression: max_tokens used to be a flat 4000 regardless of how many places were
    // actually requested, so a long trip on an intense pace could ask for far more JSON
    // than the budget allowed, truncating the response and failing with a confusing
    // "AI returned invalid JSON" error instead of a length-related one.
    it('scales max_tokens up with the number of places requested', async () => {
        service.client.chat.completions.create.mockResolvedValue(stubGroqResponse('{}'));
        await service.generateTextPrompt('Rome', 3, { pace: 'normal' });
        const fewPlacesTokens = service.client.chat.completions.create.mock.calls[0][0].max_tokens;

        await service.generateTextPrompt('Rome', 30, { pace: 'intense' });
        const manyPlacesTokens = service.client.chat.completions.create.mock.calls[1][0].max_tokens;

        expect(manyPlacesTokens).toBeGreaterThan(fewPlacesTokens);
    });

    // Measured on a 7-day route: about 1,150 tokens of reasoning and 3,000 in all, against a
    // budget of 3,450 made only for the places, so a longer answer was cut short.
    it('leaves room for the model\'s reasoning, which counts against max_tokens too', async () => {
        service.client.chat.completions.create.mockResolvedValue(stubGroqResponse('{}'));
        await service.generateTextPrompt('Asturias', 7, {});

        expect(service.client.chat.completions.create.mock.calls[0][0].max_tokens).toBeGreaterThanOrEqual(4500);
    });

    // Regression: a route cut short at the token limit came back as its first place alone, with no places list.
    it('fails clearly when the answer was cut short, instead of returning part of it', async () => {
        service.client.chat.completions.create.mockResolvedValue({
            choices: [{ finish_reason: 'length', message: { content: '{"places":[{"title":"Oviedo","category":"city"},{"title":"Gij' } }],
        });

        await expect(service.generateTextPrompt('Asturias', 7, {})).rejects.toThrow('cut short');
    });

    it('caps max_tokens at a safe ceiling for very long, intense-pace trips', async () => {
        service.client.chat.completions.create.mockResolvedValue(stubGroqResponse('{}'));
        await service.generateTextPrompt('Rome', 60, { pace: 'intense' });
        const maxTokens = service.client.chat.completions.create.mock.calls[0][0].max_tokens;

        expect(maxTokens).toBeLessThanOrEqual(8000);
    });

    // Regression: capping max_tokens alone left the prompt still asking for
    // totalDays * placesPerDay places, so a long enough trip got truncated JSON anyway.
    // The requested places-per-day must shrink too, so the prompt's own place count
    // never exceeds what the capped token budget can hold.
    it('reduces places per day, not just max_tokens, for trips too long to fit the ceiling', async () => {
        service.client.chat.completions.create.mockResolvedValue(stubGroqResponse('{}'));
        await service.generateTextPrompt('Rome', 60, { pace: 'intense' });

        const call = service.client.chat.completions.create.mock.calls.at(-1)[0];
        const longTripPrompt = call.messages[1].content;
        const [, placeCount] = longTripPrompt.match(/Generate exactly (\d+) places total/);

        expect(call.max_tokens).toBeLessThanOrEqual(8000);
        expect(Number(placeCount)).toBeLessThan(60 * 4);
    });

    it('still asks for places to visit on the longest trips, not only where to sleep', async () => {
        const [, visitCount, nightCount] = (await capturePrompt({}, 90)).match(/(\d+) places to visit, .* and (\d+) places to sleep/);

        expect(Number(visitCount)).toBeGreaterThanOrEqual(Number(nightCount));
    });

    // Regression: with only its name, a brewery was described as a maker of honey.
    it('says what each local producer is, to describe it only as that', async () => {
        const prompt = await capturePrompt({ localProducers: [{ name: 'La Rondadora', kind: 'brewery', lat: 42.435, lon: 0.304 }] });

        expect(prompt).toContain('- La Rondadora (42.435, 0.304): brewery');
        expect(prompt).toContain('going by what the list says it is');
    });

    // Regression: asked for coves near Cartagena, the model named eight that do not exist.
    it('gives the real beaches and lighthouses on the map to choose from, and forbids inventing one', async () => {
        const prompt = await capturePrompt({ seasidePlaces: [{ name: 'Cala Cortina', lat: 37.5712, lon: -0.9721 }] });

        expect(prompt).toContain('- Cala Cortina (37.571, -0.972)');
        expect(prompt).toContain('take it from this list with its exact name and coordinates. Never invent one');
    });

    // Regression: Tregandín, a long beach, was described as a small cove.
    it('asks not to describe what a beach is like, which the model does not know', async () => {
        const prompt = await capturePrompt({ seasidePlaces: [{ name: 'Playa de Tregandín', lat: 43.478, lon: -3.515 }] });

        expect(prompt).toContain('never its size, sand, dunes, cliffs, waves, services');
    });

    // Regression: a 14-day route in Asturias was 14 beaches and 8 lighthouses, without Covadonga.
    it('keeps the beaches to a part of the route unless the wishes ask for them', async () => {
        const prompt = await capturePrompt({ seasidePlaces: [{ name: 'Playa de Xagó', lat: 43.605, lon: -5.919 }] }, 4);

        expect(prompt).toContain('Unless the wishes ask for beaches or lighthouses, choose at most 3 of them for the whole route');
    });

    it('offers only a few beaches when there are no wishes, and all of them when there are', async () => {
        const seasidePlaces = Array.from({ length: 40 }, (_, index) => ({ name: `Playa ${index}`, lat: 43.6, lon: -5.9 }));
        const beachesIn = (prompt) => prompt.match(/^- Playa \d+/gm).length;

        expect(beachesIn(await capturePrompt({ seasidePlaces }, 4))).toBe(3);
        expect(beachesIn(await capturePrompt({ seasidePlaces, intention: 'playas' }, 4))).toBe(40);
    });

    it('leaves out the list of beaches and lighthouses inland', async () => {
        expect(await capturePrompt({})).not.toContain('Real beaches');
    });

    // Regression: a beach in Cantabria was described as the one with the same name in San Sebastián.
    it('warns that several places share a name, to describe the one in that town', async () => {
        expect(await capturePrompt({})).toContain('describe the one in this town');
    });
});
