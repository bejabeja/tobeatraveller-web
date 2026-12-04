import { NotFoundError } from '../errors/NotFoundError.js';

export function assertItineraryVisible(itinerary, userId) {
    if (!itinerary || (!itinerary.isPublic && itinerary.userId !== userId)) {
        throw new NotFoundError("Itinerary not found");
    }
}

// Someone else's trip answers 404, not 401: the apps take a 401 for an ended session and
// sign the person out.
export function assertItineraryOwner(itinerary, userId) {
    if (itinerary.userId !== userId) {
        throw new NotFoundError("Itinerary not found");
    }
}
