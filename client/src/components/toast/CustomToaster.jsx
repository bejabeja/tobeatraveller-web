import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Toaster } from "react-hot-toast";
import { getTopDialog, subscribeToOpenDialogs } from "../dialog/openDialogs";
import "./CustomToaster.scss";

const noDialogOnTheServer = () => null;

// On a phone the bottom of the page holds its buttons (create, save, try again) and the
// bottom-nav bar: a toast there covered the very button to retry with.
const PHONE_SCREEN_QUERY = "(max-width: 479px)";
const phoneScreen = () => window.matchMedia?.(PHONE_SCREEN_QUERY);
const subscribeToScreenSize = (onChange) => {
  const query = phoneScreen();
  if (!query) return () => {};
  // Safari before 14 only has the older addListener.
  if (!query.addEventListener) {
    query.addListener(onChange);
    return () => query.removeListener(onChange);
  }
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const isPhoneScreen = () => phoneScreen()?.matches ?? false;
const notAPhoneOnTheServer = () => false;

const CustomToaster = () => {
  // While a modal dialog is open, the browser leaves the rest of the page inert and
  // behind it: the toasts go inside the top dialog, to be seen and read out.
  const topDialog = useSyncExternalStore(subscribeToOpenDialogs, getTopDialog, noDialogOnTheServer);
  const onAPhone = useSyncExternalStore(subscribeToScreenSize, isPhoneScreen, notAPhoneOnTheServer);
  const toaster = (
    <Toaster
      position={onAPhone ? "top-center" : "bottom-right"}
      toastOptions={{
        style: {
          display: "flex",
          alignItems: "center",
          gap: "0px",
          fontWeight: 600,
          padding: "12px 20px",
          borderRadius: "8px",
          fontSize: "15px",
          width: "fit-content",
          background: "var(--toast-bg)",
          color: "var(--toast-text)",
        },
        success: {
          icon: "✅",
          style: {
            width: "fit-content",
          },
        },
        error: {
          icon: "❌",
          style: {
            width: "fit-content",
          },
        },
        loading: {
          icon: null,
        },
      }}
    />
  );
  return topDialog ? createPortal(toaster, topDialog) : toaster;
};

export default CustomToaster;
