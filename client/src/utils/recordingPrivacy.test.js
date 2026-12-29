import i18next from "i18next";
import { RECORDING_PRIVACY, withoutPageTitle } from "./recordingPrivacy";

const { maskTextFn, maskAttributeFn, blockSelector } = RECORDING_PRIVACY.session_recording;

const elementIn = (html, selector) => {
  document.body.innerHTML = html;
  return document.querySelector(selector);
};

describe("what a recording shows", () => {
  beforeAll(() => i18next.init({
    lng: "es",
    resources: { es: { translation: { home: { title: "Tu casa va contigo", tips: ["Lleva agua"] }, category: "Combustible" } } },
  }));

  it.each(["Tu casa va contigo", " Lleva agua "])("shows a text of the website: %s", (text) => {
    expect(maskTextFn(text, elementIn("<p></p>", "p"))).toBe(text);
  });

  it("covers our words where they tell something private", () => {
    expect(maskTextFn("Combustible", elementIn("<ul data-private><li></li></ul>", "li"))).toBe("***********");
  });

  it("shows a public route, but not who made it", () => {
    const html = '<div data-readable><h1>Asturias</h1><a data-private><span>@ana</span></a></div>';

    expect(maskTextFn("Asturias", elementIn(html, "h1"))).toBe("Asturias");
    expect(maskTextFn("@ana", elementIn(html, "span"))).toBe("****");
  });

  it("covers any text, keeping its shape", () => {
    const entry = elementIn("<p>Dormimos en Llanes</p>", "p");

    expect(maskTextFn("Dormimos en Llanes", entry)).toBe("******** ** ******");
  });

  it("covers a text whose place in the page is not known", () => {
    expect(maskTextFn("Llanes", null)).toBe("******");
  });

  it("shows the words of a button, to follow what is being done", () => {
    const button = elementIn('<button class="btn"><span>Editar</span></button>', "span");

    expect(maskTextFn("Editar", button)).toBe("Editar");
  });

  it.each([
    ["an item of a list", "<ul data-private><li><label><span>Toalla</span></label></li></ul>", "span"],
    ["a recent search", '<div data-private><button class="btn"><span>Toalla</span></button></div>', "span"],
    ["what was searched, when nothing is found", '<div class="empty-state"><h2>Toalla</h2></div>', "h2"],
    ["a trip to choose", "<label>Viaje<select><option>Toalla</option></select></label>", "option"],
  ])("covers %s", (_name, html, selector) => {
    expect(maskTextFn("Toalla", elementIn(html, selector))).toBe("******");
  });

  it("covers names and coordinates in the attributes, not the styles of the page", () => {
    const link = elementIn("<a>x</a>", "a");
    const stylesheet = document.createElement("link");

    expect(maskAttributeFn("href", "https://www.google.com/maps/dir/?destination=43.4,-5.9", link)).toBe("***");
    expect(maskAttributeFn("class", "place__link", link)).toBe("place__link");
    expect(maskAttributeFn("href", "/assets/index.css", stylesheet)).toBe("/assets/index.css");
  });

  it("leaves out uploaded photos, not our own pictures", () => {
    document.body.innerHTML = '<img id="ours" src="/logo.svg"><img id="uploaded" src="https://res.cloudinary.com/x.jpg">';

    expect([...document.querySelectorAll(blockSelector)].map(({ id }) => id)).toEqual(["uploaded"]);
  });
});

describe("withoutPageTitle", () => {
  it("takes the title out of an event and keeps the rest", () => {
    expect(withoutPageTitle({ event: "$pageview", properties: { title: "Asturias en furgo", $browser: "Chrome" } }))
      .toEqual({ event: "$pageview", properties: { $browser: "Chrome" } });
  });
});
