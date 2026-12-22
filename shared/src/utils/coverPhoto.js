// A trip without a photo comes with a placeholder in photoUrl, for the cards. Where only a
// photo of its own belongs (the trip's header, its share image, the edit form), use this.
export const ownCoverPhotoUrl = (itinerary) => (itinerary?.hasPhoto ? itinerary.photoUrl : null);

// Where a credit may link to: only the photo's own page on Commons, which shows its full licence.
const COMMONS_FILE_PAGE = 'https://commons.wikimedia.org/';

// A cover taken from Wikimedia Commons names who took it and its licence, as that licence asks:
// `who` to show and `sourceUrl` to link to, or null for a cover with nothing to credit.
export const coverPhotoCredit = (credit) => {
    if (!credit?.license || !credit.sourceUrl?.startsWith(COMMONS_FILE_PAGE)) return null;
    return { who: [credit.author, credit.license].filter(Boolean).join(', '), sourceUrl: credit.sourceUrl };
};
