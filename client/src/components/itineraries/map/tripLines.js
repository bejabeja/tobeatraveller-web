// The lines that join the stops of a map: by the road that arrives at each one, or straight to it
// where that is not known. The road ends on the nearest street, so it is taken up to the stop.
export const tripLines = (stops) => {
  const roadLines = [];
  const straightLines = [];
  stops.slice(1).forEach(({ position, road }, index) => {
    const previous = stops[index].position;
    if (road) roadLines.push([previous, ...road, position]);
    else straightLines.push([previous, position]);
  });
  return { roadLines, straightLines };
};
