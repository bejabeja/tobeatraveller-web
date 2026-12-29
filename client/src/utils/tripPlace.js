import { countryName, placeName } from "@tobeatraveller/shared";

// "Asturias, España": the country in the reader's language, unless the place already says it.
export const tripPlace = (location, language) => {
  const name = placeName(location, language);
  if (!name) return "";
  const { countryCode } = location;
  const country = countryCode ? countryName(countryCode, language) : null;
  const saysCountry = country && name.toLowerCase().includes(country.toLowerCase());
  return country && !saysCountry ? `${name}, ${country}` : name;
};
