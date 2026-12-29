import { useWatch } from "react-hook-form";
import TripMap from "../../../../components/itineraries/map/TripMap";
import { asTripPlace } from "./asTripPlace";

// Where the stops written so far are, beside the form.
const StopsMap = ({ control }) => {
  const [places, destination] = useWatch({ control, name: ["places", "destination"] });
  const stops = (places ?? [])
    .map(asTripPlace)
    .filter(({ latitude, longitude }) => latitude && longitude)
    .sort((one, other) => (one.dayNumber ?? 1) - (other.dayNumber ?? 1));
  if (!stops.length && !destination?.coordinates?.lat) return null;

  // The map only frames the stops when it is made: with other stops, it is another one.
  const shownStops = stops.map(({ latitude, longitude }) => `${latitude},${longitude}`).join(";");
  return <TripMap key={shownStops} location={destination?.coordinates} places={stops} />;
};

export default StopsMap;
