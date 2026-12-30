import { createPinContent } from "./createPinContent";

describe("a pin of a map", () => {
  it("is read by its name and not by what is drawn on it", () => {
    const pin = createPinContent({ className: "map__stop", drawing: "2", name: "2. Ronda" });

    expect(pin.querySelector("[aria-hidden=true]")).toHaveTextContent("2");
    expect(pin.querySelector(".visually-hidden")).toHaveTextContent("2. Ronda");
  });

  it("shows a name with HTML as the text it is", () => {
    const pin = createPinContent({ className: "map__stop", drawing: "1", name: "<img src=x onerror=alert(1)>" });

    expect(pin.querySelector("img")).toBeNull();
    expect(pin).toHaveTextContent("<img src=x onerror=alert(1)>");
  });

  it("says nothing without a name", () => {
    const pin = createPinContent({ className: "map__stop", drawing: "1" });

    expect(pin.querySelector(".visually-hidden")).toBeNull();
  });
});
