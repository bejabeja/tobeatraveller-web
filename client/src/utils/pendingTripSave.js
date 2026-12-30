// The copied route someone without an account wanted to save, noted while they create one: through Google
// they leave the site and come back, so it cannot travel with the page's own state. In this tab
// only, and not in the address, where a link could make someone's account act.
const STORAGE_KEY = "pendingTripSave";

export const rememberTripToSave = (tripId) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, tripId);
  } catch {
    // Without storage they come back to the trip and press again.
  }
};

export const forgetTripToSave = () => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was kept either.
  }
};

// Handed over once: reading it forgets it.
export const takeTripToSave = (tripId) => {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) !== tripId) return false;
    forgetTripToSave();
    return true;
  } catch {
    return false;
  }
};
