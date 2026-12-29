// Everything on the page is covered unless it is listed here, so that a new screen never shows
// somebody's words by accident. These hold only our own words, needed to follow what is being done.
const READABLE_TEXT = ".btn, nav, label, legend, .section-header__title, .auth, .legal, .cookie-consent";
// People's own words that can sit inside one of those: a list item in its label, a trip to choose.
const PRIVATE_TEXT = "[data-private], select, .autocomplete-dropdown";

const isReadable = (element) => Boolean(element?.closest(READABLE_TEXT)) && !element.closest(PRIVATE_TEXT);

const maskText = (text, element) => (isReadable(element) ? text : text.replace(/\S/g, "*"));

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
