import L from "leaflet";

// The room a label takes on the screen, with some air around it.
const LABEL_WIDTH_PX = 88;
const LABEL_HEIGHT_PX = 44;

const overlaps = (a, b) => Math.abs(a.x - b.x) < LABEL_WIDTH_PX && Math.abs(a.y - b.y) < LABEL_HEIGHT_PX;

const centreOf = (pins) => pins.reduce((sum, { px }) => sum.add(px), L.point(0, 0)).divideBy(pins.length);

const merge = (a, b) => {
  const pins = [...a.pins, ...b.pins];
  return { pins, centre: centreOf(pins) };
};

const firstOverlap = (groups) => {
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      if (overlaps(groups[i].centre, groups[j].centre)) return [i, j];
    }
  }
  return null;
};

// Pins whose labels would cover each other at this zoom, joined in one until no label covers another.
export const groupOverlappingPins = (map, pins, zoom) => {
  let groups = pins.map((pin) => {
    const px = map.project(L.latLng(Number(pin.lat), Number(pin.lon)), zoom);
    return { pins: [{ ...pin, px }], centre: px };
  });

  for (let pair = firstOverlap(groups); pair; pair = firstOverlap(groups)) {
    const [i, j] = pair;
    const joined = merge(groups[i], groups[j]);
    groups = groups.map((group, index) => (index === i ? joined : group)).filter((_, index) => index !== j);
  }

  return groups.map(({ pins: members, centre }) => ({
    pins: members.map(({ px: _px, ...pin }) => pin),
    ...(members.length === 1
      ? { lat: Number(members[0].lat), lon: Number(members[0].lon) }
      : (({ lat, lng }) => ({ lat, lon: lng }))(map.unproject(centre, zoom))),
  }));
};
