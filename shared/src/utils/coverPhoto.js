// A trip without a photo comes with a placeholder in photoUrl, for the cards. Where only a
// photo of its own belongs (the trip's header, its share image, the edit form), use this.
export const ownCoverPhotoUrl = (itinerary) => (itinerary?.hasPhoto ? itinerary.photoUrl : null);
