// About 15 m: less than two pixels at the closest a trip is seen from.
const TOLERANCE_DEGREES = 0.00015;
const COORDINATE_DECIMALS = 5;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const rounded = (degrees) => Number(degrees.toFixed(COORDINATE_DECIMALS));

const distanceToSegment = ([lat, lon], [startLat, startLon], [endLat, endLon]) => {
    // A degree of longitude is shorter the farther from the equator.
    const lonScale = Math.cos(toRadians(startLat));
    const x = (lon - startLon) * lonScale;
    const y = lat - startLat;
    const segmentX = (endLon - startLon) * lonScale;
    const segmentY = endLat - startLat;
    const lengthSquared = segmentX ** 2 + segmentY ** 2;
    const along = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, (x * segmentX + y * segmentY) / lengthSquared));
    return Math.hypot(x - along * segmentX, y - along * segmentY);
};

// The same line with only the points that give it its shape (Douglas-Peucker): a drive comes with
// thousands of [lat, lon] and a map of a phone shows a few hundred. No recursion, as a long drive
// could go too deep.
export const simplifyPath = (points) => {
    if (points.length === 0) return [];
    const kept = new Set([0, points.length - 1]);
    const segments = [[0, points.length - 1]];
    while (segments.length > 0) {
        const [start, end] = segments.pop();
        let farthest = null;
        let farthestDistance = TOLERANCE_DEGREES;
        for (let index = start + 1; index < end; index += 1) {
            const distance = distanceToSegment(points[index], points[start], points[end]);
            if (distance > farthestDistance) {
                farthest = index;
                farthestDistance = distance;
            }
        }
        if (farthest === null) continue;
        kept.add(farthest);
        segments.push([start, farthest], [farthest, end]);
    }
    return [...kept].sort((first, second) => first - second).map((index) => points[index].map(rounded));
};
