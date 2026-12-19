import { preventIosFocusZoom } from "./iosFocusZoom";

const IPHONE = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 };
const ANDROID = { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9)", platform: "Linux armv8l", maxTouchPoints: 5 };
const DEFAULT_VIEWPORT = "width=device-width, initial-scale=1.0";

const pageWithViewport = () => {
  document.head.innerHTML = `<meta name="viewport" content="${DEFAULT_VIEWPORT}">`;
  return document.querySelector('meta[name="viewport"]');
};

// Regression: on an iPhone, typing in a field zoomed the page in and left it zoomed.
describe("the zoom iOS does when a field gets the focus", () => {
  it("is turned off on an iPhone", () => {
    const viewport = pageWithViewport();

    preventIosFocusZoom(document, IPHONE);

    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=1`);
  });

  it("is left alone on Android, where the same setting would stop pinching to zoom", () => {
    const viewport = pageWithViewport();

    preventIosFocusZoom(document, ANDROID);

    expect(viewport.content).toBe(DEFAULT_VIEWPORT);
  });

  it("is turned off only once however many times it is asked", () => {
    const viewport = pageWithViewport();

    preventIosFocusZoom(document, IPHONE);
    preventIosFocusZoom(document, IPHONE);

    expect(viewport.content).toBe(`${DEFAULT_VIEWPORT}, maximum-scale=1`);
  });
});
