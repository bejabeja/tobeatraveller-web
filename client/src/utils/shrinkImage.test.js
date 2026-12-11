import { shrinkImage } from "./shrinkImage";

const MB = 1024 * 1024;

const photo = ({ size, name = "IMG_2041.jpeg", type = "image/jpeg" }) => {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

describe("shrinkImage", () => {
  let drawnCanvas;
  let encodedSize;

  beforeEach(() => {
    drawnCanvas = null;
    encodedSize = 300 * 1024;
    global.createImageBitmap = jest.fn().mockResolvedValue({ width: 4032, height: 3024, close: jest.fn() });
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function () {
      drawnCanvas = this;
      return { fillRect: jest.fn(), drawImage: jest.fn() };
    });
    jest.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback, type) => {
      const blob = new Blob(["y"], { type });
      Object.defineProperty(blob, "size", { value: encodedSize });
      callback(blob);
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    delete global.createImageBitmap;
  });

  // Regression: a trip with a photo from a phone could not be saved, the request was over Vercel's 4.5 MB.
  it("turns a big phone photo into a light JPEG of at most 1600 px a side, keeping its shape", async () => {
    const original = photo({ size: 6 * MB });

    const shrunk = await shrinkImage(original);

    expect(shrunk.type).toBe("image/jpeg");
    expect(shrunk.size).toBeLessThan(original.size);
    expect(shrunk.name).toBe("IMG_2041.jpg");
    expect([drawnCanvas.width, drawnCanvas.height]).toEqual([1600, 1200]);
  });

  it("names the photo as the JPEG it now is", async () => {
    const shrunk = await shrinkImage(photo({ size: 3 * MB, name: "playa.png", type: "image/png" }));

    expect(shrunk.name).toBe("playa.jpg");
  });

  // Regression: a big animated GIF came out as a still JPEG of its first frame.
  it("leaves an animated GIF as it is, however big", async () => {
    const original = photo({ size: 3 * MB, name: "furgo.gif", type: "image/gif" });

    expect(await shrinkImage(original)).toBe(original);
  });

  it("leaves a small, light photo as it is", async () => {
    global.createImageBitmap.mockResolvedValue({ width: 800, height: 600, close: jest.fn() });
    const original = photo({ size: 200 * 1024 });

    expect(await shrinkImage(original)).toBe(original);
  });

  it("keeps the original when redrawing it would not make it lighter", async () => {
    encodedSize = 7 * MB;
    const original = photo({ size: 6 * MB });

    expect(await shrinkImage(original)).toBe(original);
  });

  it("sends the photo as it is when the browser cannot redraw it", async () => {
    global.createImageBitmap.mockRejectedValue(new Error("unsupported"));
    const original = photo({ size: 6 * MB });

    expect(await shrinkImage(original)).toBe(original);
  });
});
