import { countryName, locationLine } from "@tobeatraveller/shared";

// "Asturias, España": the country in the reader's language, unless the place already says it.
export const tripPlace = (location, language) => {
  const { name, countryCode } = location ?? {};
  if (!name) return "";
  const country = countryCode ? countryName(countryCode, language) : null;
  const saysCountry = country && name.toLowerCase().includes(country.toLowerCase());
  return locationLine({ name, country: saysCountry ? null : country });
};
