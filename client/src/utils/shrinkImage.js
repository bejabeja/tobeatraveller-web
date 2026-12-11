const MAX_IMAGE_SIDE_PX = 1600;
const JPEG_QUALITY = 0.82;
const JPEG_TYPE = "image/jpeg";
// A photo already this light goes as it is: shrinking it would only cost quality.
const LIGHT_ENOUGH_BYTES = 500 * 1024;
const TRANSPARENT_BACKGROUND_FILL = "#ffffff";
// Redrawn on a canvas it would keep only its first frame.
const ANIMATED_TYPES = new Set(["image/gif"]);

const toJpegBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, JPEG_TYPE, JPEG_QUALITY));

const jpegName = (fileName) => `${fileName.replace(/\.[^.]+$/, "")}.jpg`;

// Vercel refuses a request over 4.5 MB before it reaches the API, and one photo from a phone is
// often bigger than that. A browser that cannot redraw the photo sends it as it is.
export const shrinkImage = async (file) => {
  if (!file?.type?.startsWith("image/") || ANIMATED_TYPES.has(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_IMAGE_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= LIGHT_ENOUGH_BYTES) {
      bitmap.close();
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = TRANSPARENT_BACKGROUND_FILL;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await toJpegBlob(canvas);
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], jpegName(file.name), { type: JPEG_TYPE, lastModified: file.lastModified });
  } catch {
    return file;
  }
};
