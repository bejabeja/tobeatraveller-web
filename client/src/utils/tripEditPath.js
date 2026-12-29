// An experience has its own editor, made of steps.
export const tripEditPath = ({ id, source }) => (source === "experience" ? `/experience/edit/${id}` : `/itinerary/edit/${id}`);
