import { render, screen } from "@testing-library/react";

jest.mock("maplibre-gl", () => ({ setWorkerUrl: jest.fn() }), { virtual: true });
jest.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => "worker.js", { virtual: true });
jest.mock("@maplibre/maplibre-gl-leaflet", () => ({ maplibreGL: jest.fn() }), { virtual: true });
jest.mock("react-leaflet", () => ({
  MapContainer: () => <div data-testid="map" />,
  Marker: () => null,
  Popup: () => null,
  useMap: jest.fn(),
  useMapEvents: jest.fn(),
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }));
jest.mock("../../services/itineraries", () => ({
  getDestinations: jest.fn(() => Promise.resolve([])),
  getItinerariesByFilters: jest.fn(),
  getPlacesInBounds: jest.fn(),
}));

import { getDestinations } from "../../services/itineraries";
import WorldMap from "./WorldMap";

const originalGetContext = HTMLCanvasElement.prototype.getContext;

describe("WorldMap", () => {
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    jest.clearAllMocks();
  });

  // Regression: without WebGL2 the map threw and took the whole page with it, so home and Explore
  // showed "Something went wrong" in browsers with no graphics card.
  it("says the browser cannot show the map, instead of drawing it, when there is no WebGL2", () => {
    HTMLCanvasElement.prototype.getContext = jest.fn(() => null);

    render(<WorldMap />);

    expect(screen.getByText("home.worldMapUnavailable")).toBeInTheDocument();
    expect(screen.queryByTestId("map")).not.toBeInTheDocument();
    expect(getDestinations).not.toHaveBeenCalled();
  });

  it("draws the map when the browser has WebGL2", () => {
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({ getExtension: () => null }));

    render(<WorldMap />);

    expect(screen.getByTestId("map")).toBeInTheDocument();
    expect(screen.queryByText("home.worldMapUnavailable")).not.toBeInTheDocument();
  });
});
