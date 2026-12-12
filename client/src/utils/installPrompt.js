// Android and Chrome announce once, early, that the site can be installed: the notice is kept
// from the start, before any screen that offers installing is on screen, and shown when asked.
let state = { canPrompt: false, installed: false };
let deferredPrompt = null;
const listeners = new Set();

const setState = (partial) => {
  state = { ...state, ...partial };
  listeners.forEach((listener) => listener());
};

export const listenForInstallPrompt = (target = window) => {
  target.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    setState({ canPrompt: true });
  });
  target.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setState({ canPrompt: false, installed: true });
  });
};

export const subscribeInstallPrompt = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getInstallPromptState = () => state;

// The browser lets its notice be shown once: if it is turned down, it announces a new one later.
export const showInstallPrompt = async () => {
  if (!deferredPrompt) return false;
  const event = deferredPrompt;
  deferredPrompt = null;
  setState({ canPrompt: false });
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === "accepted";
};

export const isOpenedAsInstalledApp = (win = window) =>
  win.matchMedia?.("(display-mode: standalone)").matches === true || win.navigator.standalone === true;

// iPadOS says it is a Mac: a Mac with a touch screen is an iPad.
export const isAppleMobileDevice = (nav = navigator) =>
  /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);

export const isAndroidDevice = (nav = navigator) => /Android/i.test(nav.userAgent);

// Chrome, Edge and Samsung Internet can announce it; Firefox and Safari never do.
export const browserCanOfferInstall = (win = window) => "onbeforeinstallprompt" in win;
