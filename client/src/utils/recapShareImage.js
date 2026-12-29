import { CANVAS_COLORS, CANVAS_TEXT_FONT, canvasToPngBlob, drawBrandMark, roundedRect, wrapText } from "./canvasDrawing";

// Story size, as the passport image.
const WIDTH = 1080;
const HEIGHT = 1920;
const PADDING = 90;
const CONTENT_WIDTH = WIDTH - PADDING * 2;

// Instagram covers the top and the bottom of a story with its own buttons.
const HEADER_Y = 290;
const MARK_DIAMETER = 110;
const FIGURES_TOP = 560;
const FIGURE_ROW_HEIGHT = 270;
const FIGURES_PER_ROW = 2;
const PANEL_PADDING = 50;
const PANEL_LINE_HEIGHT = 74;
const PANEL_MAX_LINES = 3;
const SIGNATURE_LINE_Y = 1570;

const drawFigure = (context, { value, label }, x, y) => {
  const width = CONTENT_WIDTH / FIGURES_PER_ROW - 30;
  context.fillStyle = CANVAS_COLORS.cream;
  context.font = `700 150px ${CANVAS_TEXT_FONT}`;
  context.fillText(String(value), x, y, width);
  context.fillStyle = CANVAS_COLORS.creamSoft;
  context.font = `400 44px ${CANVAS_TEXT_FONT}`;
  context.fillText(label, x, y + 66, width);
};

const drawLongestTrip = (context, { label, text }, top) => {
  context.font = `700 56px ${CANVAS_TEXT_FONT}`;
  const lines = wrapText(context, text, CONTENT_WIDTH - PANEL_PADDING * 2, PANEL_MAX_LINES);
  roundedRect(context, PADDING, top, CONTENT_WIDTH, 150 + lines.length * PANEL_LINE_HEIGHT, 48);
  context.fillStyle = CANVAS_COLORS.creamVeil;
  context.fill();
  context.fillStyle = CANVAS_COLORS.cream;
  lines.forEach((line, index) => context.fillText(line, PADDING + PANEL_PADDING, top + 168 + index * PANEL_LINE_HEIGHT, CONTENT_WIDTH - PANEL_PADDING * 2));
  context.fillStyle = CANVAS_COLORS.peach;
  context.font = `700 34px ${CANVAS_TEXT_FONT}`;
  context.fillText(label.toUpperCase(), PADDING + PANEL_PADDING, top + 82, CONTENT_WIDTH - PANEL_PADDING * 2);
};

// Draws the story-sized card of the year and returns it as a PNG blob. Texts come already
// translated and chosen: what is private never gets here unless its owner said so.
export const createRecapShareImage = async ({ title, figures, longestTrip, signature }) => {
  // The page may not have used this weight yet, and a canvas doesn't wait for it.
  await document.fonts?.load(`700 56px ${CANVAS_TEXT_FONT}`);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");

  context.fillStyle = CANVAS_COLORS.petrol;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  drawBrandMark(context, PADDING + MARK_DIAMETER / 2, HEADER_Y, MARK_DIAMETER);
  context.fillStyle = CANVAS_COLORS.cream;
  context.font = `700 52px ${CANVAS_TEXT_FONT}`;
  context.textBaseline = "middle";
  context.fillText(title, PADDING + MARK_DIAMETER + 34, HEADER_Y, CONTENT_WIDTH - MARK_DIAMETER - 34);
  context.textBaseline = "alphabetic";

  figures.forEach((figure, index) => {
    const column = index % FIGURES_PER_ROW;
    const row = Math.floor(index / FIGURES_PER_ROW);
    drawFigure(context, figure, PADDING + column * (CONTENT_WIDTH / FIGURES_PER_ROW), FIGURES_TOP + row * FIGURE_ROW_HEIGHT);
  });

  if (longestTrip) {
    const rows = Math.ceil(figures.length / FIGURES_PER_ROW);
    drawLongestTrip(context, longestTrip, FIGURES_TOP + rows * FIGURE_ROW_HEIGHT - 80);
  }

  context.fillStyle = CANVAS_COLORS.creamVeil;
  context.fillRect(PADDING, SIGNATURE_LINE_Y, CONTENT_WIDTH, 3);
  context.fillStyle = CANVAS_COLORS.creamSoft;
  context.font = `400 42px ${CANVAS_TEXT_FONT}`;
  context.fillText(signature, PADDING, SIGNATURE_LINE_Y + 82, CONTENT_WIDTH);

  return canvasToPngBlob(canvas, "Could not render the recap image");
};
