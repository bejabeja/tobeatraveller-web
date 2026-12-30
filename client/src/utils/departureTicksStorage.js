const STORAGE_KEY = "departure-checklist";
const MAX_AGE_DAYS = 30;
const MILLISECONDS_PER_DAY = 86400000;

// The browser can refuse to keep anything: the checklist works the same, only until the page is closed.
export const clearDepartureTicks = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was kept either.
  }
};

const isKept = (kept, now) => Array.isArray(kept?.positions) && now - kept.savedAt <= MAX_AGE_DAYS * MILLISECONDS_PER_DAY;

// The positions ticked. What is too old or damaged is taken off the device, as the privacy policy says.
export const readDepartureTicks = (now = Date.now()) => {
  try {
    const kept = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (isKept(kept, now)) return kept.positions;
  } catch {
    // Damaged: removed below.
  }
  clearDepartureTicks();
  return [];
};

export const saveDepartureTicks = (positions, now = Date.now()) => {
  if (positions.length === 0) {
    clearDepartureTicks();
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: now, positions }));
  } catch {
    // Nothing to do: they are still on the screen.
  }
};
