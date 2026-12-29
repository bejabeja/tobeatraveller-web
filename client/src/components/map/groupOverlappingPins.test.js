import L from "leaflet";
import { groupOverlappingPins } from "./groupOverlappingPins";

const map = {
  project: (latlng, zoom) => L.CRS.EPSG3857.latLngToPoint(latlng, zoom),
  unproject: (point, zoom) => L.CRS.EPSG3857.pointToLatLng(point, zoom),
};
const EUROPE_ZOOM = 4;
const PLACES = [
  ["porto", 41.15, -8.6], ["lisboa", 38.7, -9.1], ["faro", 37, -7.9], ["asturias", 43.4, -5.8], ["cadiz", 36.5, -6.3],
  ["granada", 37.2, -3.6], ["pirineos", 42.6, 0.5], ["provenza", 43.8, 5], ["toscana", 43.4, 11.2], ["roma", 41.9, 12.5],
  ["cerdena", 40, 9], ["alsacia", 48.3, 7.4], ["dolomitas", 46.4, 11.8], ["patras", 38.2, 21.7], ["lofoten", 68.2, 14],
];
const pins = PLACES.map(([id, lat, lon]) => ({ id, lat: String(lat), lon: String(lon) }));
const idsOf = (group) => group.pins.map(({ id }) => id);

it("leaves no label on top of another, with every route in exactly one", () => {
  const groups = groupOverlappingPins(map, pins, EUROPE_ZOOM);
  const points = groups.map(({ lat, lon }) => map.project(L.latLng(lat, lon), EUROPE_ZOOM));

  points.forEach((a, i) => points.slice(i + 1).forEach((b) => {
    expect(Math.abs(a.x - b.x) >= 87.9 || Math.abs(a.y - b.y) >= 43.9).toBe(true);
  }));
  expect(groups.flatMap(idsOf).sort()).toEqual(pins.map(({ id }) => id).sort());
  expect(groups.length).toBeLessThan(pins.length);
});

it("keeps a route with room around it at its own place", () => {
  const lofoten = groupOverlappingPins(map, pins, EUROPE_ZOOM).find((group) => idsOf(group).includes("lofoten"));

  expect(lofoten).toEqual({ pins: [{ id: "lofoten", lat: "68.2", lon: "14" }], lat: 68.2, lon: 14 });
});

it("shows every route by itself once the zoom gives them room", () => {
  expect(groupOverlappingPins(map, pins, 9)).toHaveLength(pins.length);
});
