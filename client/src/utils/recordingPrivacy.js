import i18next from "i18next";

// Everything on the page is covered unless it is one of our own texts or is in one of these, so
// that a new screen never shows somebody's words by accident. [data-readable] is for the routes
// anyone can see; the rest hold only our words, some with a figure in them.
const READABLE_TEXT = "[data-readable], .btn, nav, label, legend, .section-header__title, .auth, .legal, .cookie-consent";
// People's own things that can sit inside one of those, or be told with our words: a list item in
// its label, a trip to choose, the category of an expense.
const PRIVATE_TEXT = "[data-private], select, .autocomplete-dropdown";

const textsIn = (value) => (typeof value === "string" ? [value.trim()] : Object.values(value ?? {}).flatMap(textsIn));

const textsByLocale = new Map();
const isTextOf = (language, text) => {
  const locale = i18next.getResourceBundle?.(language, "translation");
  if (!locale) return false;
  if (!textsByLocale.has(locale)) textsByLocale.set(locale, new Set(textsIn(locale)));
  return textsByLocale.get(locale).has(text.trim());
};
const isOurText = (text) => (i18next.languages ?? []).some((language) => isTextOf(language, text));

const isPrivate = (element) => !element || Boolean(element.closest(PRIVATE_TEXT));
const isReadable = (text, element) => !isPrivate(element) && (Boolean(element.closest(READABLE_TEXT)) || isOurText(text));

const maskText = (text, element) => (isReadable(text, element) ? text : text.replace(/\S/g, "*"));

// Names and coordinates also travel in the attributes of the page.
const TELLING_ATTRIBUTES = ["alt", "aria-description", "aria-label", "content", "datetime", "href", "placeholder", "title"];
const HIDDEN = "***";

const isStylesheet = (element) => element?.tagName === "LINK";

const maskAttribute = (name, value, element) => (
  TELLING_ATTRIBUTES.includes(name) && !isStylesheet(element) ? HIDDEN : value
);

export const RECORDING_PRIVACY = {
  session_recording: {
    maskAllInputs: true,
    maskTextSelector: "*",
    maskTextFn: maskText,
    maskAttributeFn: maskAttribute,
    // Uploaded photos, and maps that would tell where someone sleeps. Our own pictures have a local address.
    blockSelector: 'img:not([src^="/"]), canvas, video, .leaflet-container, [style*="url("]',
  },
  enable_recording_console_log: false,
  // The addresses asked for along the way say which places are searched and which map is looked at.
  capture_performance: false,
  mask_all_text: true,
  mask_all_element_attributes: true,
  mask_personal_data_properties: true,
  custom_personal_data_properties: ["token", "ref", "q", "location"],
};

// The title of a page is the name of a trip or of a person.
export const withoutPageTitle = (event) => {
  if (!event?.properties) return event;
  const { title: _title, ...properties } = event.properties;
  return { ...event, properties };
};
