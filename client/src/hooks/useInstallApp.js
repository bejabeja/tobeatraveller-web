import { useState, useSyncExternalStore } from "react";
import {
  browserCanOfferInstall, getInstallPromptState, isAndroidDevice, isAppleMobileDevice, isOpenedAsInstalledApp, showInstallPrompt, subscribeInstallPrompt,
} from "../utils/installPrompt";

export const INSTALL_MODES = Object.freeze({
  PROMPT: "prompt",
  APPLE_STEPS: "apple",
  ANDROID_STEPS: "android",
  INSTALLED: "installed",
  // A browser that announces it has not: already installed, or not decided yet. Which one cannot
  // be told, so it is neither offered again nor called impossible.
  NOT_OFFERED: "not-offered",
  UNAVAILABLE: "unavailable",
});

const modeFor = ({ canPrompt, installed }) => {
  if (installed || isOpenedAsInstalledApp()) return INSTALL_MODES.INSTALLED;
  // Chrome and Edge, on a phone or a computer: the browser's own notice installs it.
  if (canPrompt) return INSTALL_MODES.PROMPT;
  if (browserCanOfferInstall()) return INSTALL_MODES.NOT_OFFERED;
  // Safari on iPhone and Firefox on Android never announce it, but can add it from their menu.
  if (isAppleMobileDevice()) return INSTALL_MODES.APPLE_STEPS;
  if (isAndroidDevice()) return INSTALL_MODES.ANDROID_STEPS;
  return INSTALL_MODES.UNAVAILABLE;
};

export const useInstallApp = () => {
  const promptState = useSyncExternalStore(subscribeInstallPrompt, getInstallPromptState);
  const [stepsOpen, setStepsOpen] = useState(false);
  const mode = modeFor(promptState);
  const canInstall = [INSTALL_MODES.PROMPT, INSTALL_MODES.APPLE_STEPS, INSTALL_MODES.ANDROID_STEPS].includes(mode);

  const install = () => {
    if (mode === INSTALL_MODES.PROMPT) return showInstallPrompt();
    if (canInstall) setStepsOpen(true);
    return Promise.resolve(false);
  };

  return {
    mode,
    canInstall,
    install,
    // Which steps to show, while they are open: "apple" or "android".
    installSteps: stepsOpen ? mode : null,
    closeInstallSteps: () => setStepsOpen(false),
  };
};
