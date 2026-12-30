// What someone without an account wanted to save (the id of a copied route, or a tool's name),
// noted while they create one: through Google they leave the site and come back, so it cannot
// travel with the page's own state. In this tab only, and not in the address, where a link
// could make someone's account act.
const STORAGE_KEY = "pendingSave";

export const rememberToSave = (what) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, what);
  } catch {
    // Without storage they come back to the page and press again.
  }
};

export const forgetToSave = () => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was kept either.
  }
};

// Handed over once: reading it forgets it.
export const takeToSave = (what) => {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) !== what) return false;
    forgetToSave();
    return true;
  } catch {
    return false;
  }
};
