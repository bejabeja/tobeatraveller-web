import { ITINERARY_DRAFT_MAX_AGE_DAYS } from "@tobeatraveller/shared";

// The photos of an unfinished trip, kept with its draft in this browser's IndexedDB: files are
// too big for localStorage. Nothing leaves the device, and they go when the draft goes.
const DATABASE_NAME = "tobeatraveller-drafts";
const DATABASE_VERSION = 1;
const STORE_NAME = "itineraryDraftPhotos";
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const openDatabase = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const withStore = async (mode, action) => {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = action(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
};

// The browser can refuse (private window, full storage, no IndexedDB): photos in a draft are a
// convenience, so none of these may ever break the page.
export const saveItineraryDraftPhotos = (userId, { cover, gallery }) =>
  withStore("readwrite", (store) => store.put({ cover, gallery, savedAt: Date.now() }, userId)).catch(() => {});

export const clearItineraryDraftPhotos = (userId) =>
  withStore("readwrite", (store) => store.delete(userId)).catch(() => {});

const isTooOld = ({ savedAt }) => Date.now() - savedAt > ITINERARY_DRAFT_MAX_AGE_DAYS * MILLISECONDS_PER_DAY;

// Kept no longer than the draft itself, as the privacy policy says: too old, they are removed.
export const readItineraryDraftPhotos = async (userId) => {
  try {
    const photos = await withStore("readonly", (store) => store.get(userId));
    if (!photos) return null;
    if (isTooOld(photos)) {
      await clearItineraryDraftPhotos(userId);
      return null;
    }
    return { cover: photos.cover, gallery: photos.gallery };
  } catch {
    return null;
  }
};

// Signing out leaves nothing of what the person chose on a device that may be shared.
export const clearAllItineraryDraftPhotos = () =>
  withStore("readwrite", (store) => store.clear()).catch(() => {});
