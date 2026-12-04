// Puts each trip's author on it with one query for the whole page, not one per trip.
export async function attachAuthors(userRepository, itineraries) {
    if (!itineraries.length) return;

    const authorIds = [...new Set(itineraries.map(itinerary => itinerary.userId))];
    const authors = await userRepository.getUsersByIds(authorIds);
    const authorsById = new Map(authors.map(author => [author.id, author]));

    for (const itinerary of itineraries) {
        const author = authorsById.get(itinerary.userId);
        if (author) itinerary.addUser(author.toSimpleDTO());
    }
}
