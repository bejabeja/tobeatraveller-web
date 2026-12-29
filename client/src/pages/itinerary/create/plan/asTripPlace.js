// A stop as the form keeps it, turned into one as a saved trip has it.
export const asTripPlace = ({ infoPlace, ...place }) => ({
  ...place,
  name: infoPlace?.name,
  latitude: infoPlace?.coordinates?.lat,
  longitude: infoPlace?.coordinates?.lon,
});
