import L from "leaflet";

// Pins close enough to visually overlap at the current zoom get
// grouped into clusters (transitively: A-close-to-B and B-close-to-C join
// the same cluster even if A and C aren't close enough on their own), then
// spread apart in screen-pixel space (not degrees) around their cluster's
// centroid. The max displacement is a fixed number of pixels regardless of
// zoom, so it never amounts to more than a short on-screen nudge - a
// degree-based offset used to represent a wildly different real-world
// distance depending on zoom, enough to displace a pin into a neighboring
// country at low zoom (e.g. Tuscany clustering with Rome and landing in
// Bosnia, 6 degrees/~650km away from their shared centroid).
const DEFAULT_OVERLAP_PX = 40;
const DEFAULT_SPREAD_PX = 22;

export const spreadOverlappingPins = (map, pins, zoom, { overlapPx = DEFAULT_OVERLAP_PX, spreadPx: spreadRadiusPx = DEFAULT_SPREAD_PX } = {}) => {
  const points = pins.map((pin) => {
    const latlng = L.latLng(parseFloat(pin.lat), parseFloat(pin.lon));
    return { ...pin, latlng, px: map.project(latlng, zoom) };
  });

  const clusterOf = points.map((_, i) => i);
  const find = (i) => (clusterOf[i] === i ? i : (clusterOf[i] = find(clusterOf[i])));
  const union = (a, b) => { clusterOf[find(a)] = find(b); };

  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (points[i].px.distanceTo(points[j].px) < overlapPx) union(i, j);
    }
  }

  const clusterMembers = {};
  points.forEach((_, i) => {
    const root = find(i);
    (clusterMembers[root] ??= []).push(i);
  });

  return points.map((point, i) => {
    const members = clusterMembers[find(i)];
    if (members.length === 1) return { ...point, lat: point.latlng.lat, lon: point.latlng.lng };

    const centroidPx = members
      .reduce((acc, idx) => acc.add(points[idx].px), L.point(0, 0))
      .divideBy(members.length);
    const angle = (members.indexOf(i) / members.length) * 2 * Math.PI;
    const spreadPx = centroidPx.add(L.point(Math.cos(angle) * spreadRadiusPx, Math.sin(angle) * spreadRadiusPx));
    const spreadLatLng = map.unproject(spreadPx, zoom);
    return { ...point, lat: spreadLatLng.lat, lon: spreadLatLng.lng };
  });
};
