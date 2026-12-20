import { describe, expect, it } from 'vitest';
import { guessPlaceCategory } from '../../utils/placeCategoryGuess.js';

// A place added by hand started as "Other", and almost nobody changed it: the trip showed the same
// icon for a beach, a campsite and a cathedral.
describe('guessPlaceCategory', () => {
    it('trusts the kind of place the map gives when it is a clear one', () => {
        expect(guessPlaceCategory({ name: 'Camping Covadonga', mapCategory: 'camping.camp_site' })).toBe('camping');
        expect(guessPlaceCategory({ name: 'Prado Museum', mapCategory: 'entertainment.museum' })).toBe('monument');
    });

    // Seen on the map: the Catedral de Burgos came as a ticket shop and Picos de Europa as a café.
    it('reads the name when the kind the map gives says nothing about the place', () => {
        expect(guessPlaceCategory({ name: 'Catedral de Burgos', mapCategory: 'commercial.tickets_and_lottery' })).toBe('monument');
        expect(guessPlaceCategory({ name: 'Picos de Europa', mapCategory: 'catering.cafe' })).toBe('nature');
    });

    it('reads the name in the languages of the app, with or without accents', () => {
        expect(guessPlaceCategory({ name: 'Playa de Torimbia' })).toBe('beach');
        expect(guessPlaceCategory({ name: 'Plage du Pyla' })).toBe('beach');
        expect(guessPlaceCategory({ name: 'Mirador del Fito' })).toBe('nature');
        expect(guessPlaceCategory({ name: 'Estacion de esqui de Formigal' })).toBe('sport');
        expect(guessPlaceCategory({ name: 'Área de autocaravanas de Llanes' })).toBe('camping');
        expect(guessPlaceCategory({ name: 'Castello di Miramare' })).toBe('monument');
        expect(guessPlaceCategory({ name: 'Aeropuerto de Bilbao' })).toBe('transport');
        expect(guessPlaceCategory({ name: 'Isla de Ons' })).toBe('island');
    });

    it('tells a national park from a park in a city', () => {
        expect(guessPlaceCategory({ name: 'Parque Nacional de Ordesa' })).toBe('nature');
        expect(guessPlaceCategory({ name: 'Parque del Retiro' })).toBe('park');
    });

    it('matches whole words only', () => {
        expect(guessPlaceCategory({ name: 'Torrevieja' })).toBeNull();
    });

    it('guesses nothing when the place is not recognised', () => {
        expect(guessPlaceCategory({ name: 'Casa Marcial' })).toBeNull();
        expect(guessPlaceCategory({})).toBeNull();
    });
});
