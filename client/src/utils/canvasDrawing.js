// Small drawing helpers shared by the story-sized share images.

// The colours of the design system (client/src/index.scss), which a canvas can't read.
export const CANVAS_COLORS = Object.freeze({
  petrol: "#1E4E55",
  petrolSoft: "rgba(30, 78, 85, 0.45)",
  petrolLight: "#D5E2E1",
  orange: "#B5501B",
  peach: "#F0B48F",
  cream: "#FBF4EC",
  creamSoft: "rgba(251, 244, 236, 0.8)",
  creamVeil: "rgba(251, 244, 236, 0.12)",
  white: "#fff",
  textSoft: "#5E676D",
});

export const CANVAS_TEXT_FONT = "'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// Drawn by hand instead of context.roundRect, which Safari only has since 16.
export const roundedRect = (context, x, y, width, height, radius) => {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
};

// Canvas has no letter-spacing on every browser yet, so it is spread by hand.
export const spacedText = (text) => text.split("").join(" ");

export const canvasToPngBlob = (canvas, errorMessage) => new Promise((resolve, reject) => {
  canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error(errorMessage))), "image/png");
});

// Proportions of the ink seal, relative to its radius (a 300px seal has a
// 14px ring and a dashed inner ring 34px in).
const SEAL_RING_WIDTH = 14 / 300;
const SEAL_INNER_RING_INSET = 34 / 300;
const SEAL_INNER_RING_WIDTH = 6 / 300;
const SEAL_DASH = 22 / 300;
const SEAL_DASH_GAP = 16 / 300;
// An ink seal like the passport's stamps: white disc, solid ring, dashed inner ring.
export const drawInkSeal = (context, centerX, centerY, radius) => {
  context.save();
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2);
  context.fillStyle = CANVAS_COLORS.white;
  context.fill();
  context.lineWidth = radius * SEAL_RING_WIDTH;
  context.strokeStyle = CANVAS_COLORS.petrol;
  context.stroke();
  context.beginPath();
  context.setLineDash([radius * SEAL_DASH, radius * SEAL_DASH_GAP]);
  context.arc(centerX, centerY, radius - radius * SEAL_INNER_RING_INSET, 0, Math.PI * 2);
  context.lineWidth = radius * SEAL_INNER_RING_WIDTH;
  context.strokeStyle = CANVAS_COLORS.petrolSoft;
  context.stroke();
  context.restore();
};

// As in public/logo-mark.svg, in a 200x200 box.
const MARK_BOX = 200;
const MARK_DOTS = [[92, 133.9, 7.5], [111.8, 123.1, 7.5], [103.6, 104.8, 7.5], [83.8, 94.3, 7.5], [95.5, 76.9, 7.5], [58, 140, 17]];
const MARK_RING = { x: 138, y: 62, radius: 21, width: 13 };

export const drawBrandMark = (context, centerX, centerY, diameter) => {
  const drawDot = (x, y, radius) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  context.save();
  context.translate(centerX - diameter / 2, centerY - diameter / 2);
  context.scale(diameter / MARK_BOX, diameter / MARK_BOX);
  context.fillStyle = CANVAS_COLORS.orange;
  drawDot(MARK_BOX / 2, MARK_BOX / 2, MARK_BOX / 2);
  context.fillStyle = CANVAS_COLORS.cream;
  MARK_DOTS.forEach((dot) => drawDot(...dot));
  context.beginPath();
  context.arc(MARK_RING.x, MARK_RING.y, MARK_RING.radius, 0, Math.PI * 2);
  context.lineWidth = MARK_RING.width;
  context.strokeStyle = CANVAS_COLORS.cream;
  context.stroke();
  context.restore();
};

const ELLIPSIS = "…";

// The text in as many lines as it needs to fit `maxWidth`, up to `maxLines`: what is left over is cut.
export const wrapText = (context, text, maxWidth, maxLines) => {
  const lines = [""];
  text.split(/\s+/).forEach((word) => {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (!lines.at(-1) || context.measureText(longer).width <= maxWidth) lines[lines.length - 1] = longer;
    else lines.push(word);
  });
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}${ELLIPSIS}`];
};
