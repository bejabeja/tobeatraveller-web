// Where a day of a trip goes, from its first visit to its last; the night is said apart.
export const dayLeg = ({ stops, night }) => {
    const visits = stops.filter((stop) => stop !== night).map(({ place }) => place.name);
    if (visits.length === 0) return night.place.name;
    return visits.length === 1 ? visits[0] : `${visits[0]} → ${visits.at(-1)}`;
};
