// The Cloudinary part is kept in sync with api/src/utils/cloudinaryUrl.js (api/ doesn't depend on
// client/ or shared/, so this transformation logic is duplicated by necessity).
const UPLOAD_MARKER = "/upload/";
const UNSPLASH_HOST = "images.unsplash.com";
// Light enough for a card, with no difference to see at its size.
const UNSPLASH_QUALITY = "70";

const optimizedCloudinaryUrl = (url, width) => {
  const transformations = ["f_auto", "q_auto", width && `w_${width}`].filter(Boolean).join(",");
  return url.replace(UPLOAD_MARKER, `${UPLOAD_MARKER}${transformations}/`);
};

// The official routes' photos come from Unsplash, which resizes them by the address too:
// the height follows the width, so the crop keeps its shape.
const optimizedUnsplashUrl = (url, width) => {
  const resized = new URL(url);
  const { searchParams } = resized;
  const originalWidth = Number(searchParams.get("w"));
  const originalHeight = Number(searchParams.get("h"));
  if (originalWidth && originalHeight) searchParams.set("h", String(Math.round((originalHeight * width) / originalWidth)));
  searchParams.set("w", String(width));
  searchParams.set("q", UNSPLASH_QUALITY);
  return resized.toString();
};

// A photo at the size it is shown, and in the lightest format the browser takes.
export const optimizedImageUrl = (url, { width } = {}) => {
  if (!url) return url;
  if (url.includes("res.cloudinary.com") && url.includes(UPLOAD_MARKER)) return optimizedCloudinaryUrl(url, width);
  if (width && url.includes(UNSPLASH_HOST)) return optimizedUnsplashUrl(url, width);
  return url;
};
