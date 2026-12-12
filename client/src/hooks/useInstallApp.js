import { useState, useSyncExternalStore } from "react";
import {
  getInstallPromptState, isAppleMobileDevice, isMobileDevice, isOpenedAsInstalledApp, showInstallPrompt, subscribeInstallPrompt,
} from "../utils/installPrompt";

// On Android and Chrome the browser's own notice installs it; Safari on iPhone has none, so the
// steps to add it to the home screen are shown instead. Offered only on a phone or a tablet,
// and never where it is already open as an installed app.
export const useInstallApp = () => {
  const { canPrompt, installed } = useSyncExternalStore(subscribeInstallPrompt, getInstallPromptState);
  const [appleStepsOpen, setAppleStepsOpen] = useState(false);
  const isAppleDevice = isAppleMobileDevice();

  const canInstall = isMobileDevice() && !installed && !isOpenedAsInstalledApp() && (canPrompt || isAppleDevice);

  const install = () => {
    if (canPrompt) return showInstallPrompt();
    if (isAppleDevice) setAppleStepsOpen(true);
    return Promise.resolve(false);
  };

  return { canInstall, install, appleStepsOpen, closeAppleSteps: () => setAppleStepsOpen(false) };
};
