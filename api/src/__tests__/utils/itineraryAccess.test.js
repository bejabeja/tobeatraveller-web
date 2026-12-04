import { describe, expect, it } from 'vitest';
import { assertItineraryVisible } from '../../utils/itineraryAccess.js';

describe('assertItineraryVisible()', () => {
    // Regression: liking or commenting on an id that does not exist went on to the
    // insert and answered 500 from the foreign key.
    it('answers not found when the itinerary does not exist', () => {
        expect(() => assertItineraryVisible(null, 'user-1')).toThrow(expect.objectContaining({ statusCode: 404 }));
    });

    it('answers not found for a private itinerary of someone else', () => {
        expect(() => assertItineraryVisible({ isPublic: false, userId: 'user-2' }, 'user-1')).toThrow(expect.objectContaining({ statusCode: 404 }));
    });

    it('lets the owner see their private itinerary and anyone see a public one', () => {
        expect(() => assertItineraryVisible({ isPublic: false, userId: 'user-1' }, 'user-1')).not.toThrow();
        expect(() => assertItineraryVisible({ isPublic: true, userId: 'user-2' }, 'user-1')).not.toThrow();
    });
});
