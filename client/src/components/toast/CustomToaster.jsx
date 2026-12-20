import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Toaster } from "react-hot-toast";
import { getTopDialog, subscribeToOpenDialogs } from "../dialog/openDialogs";

const noDialogOnTheServer = () => null;

const GAP_BELOW_THE_APP_BAR = "0.75rem";

// At the top, under the bar: at the bottom the toast covered the button to save or to try
// again (the diary's, "Create trip"'s), on a wide screen as on a phone.
const TOASTER_POSITION = "top-center";

// A light card that reads the same for every kind: the kind shows in its icon and the stripe on
// its left, in the colour of the errors under a field for an error, and the text stays dark.
const TOAST_MAX_WIDTH = "min(420px, calc(100vw - 2rem))";

const toastStyle = (accentColor) => ({
  display: "flex",
  alignItems: "center",
  gap: "4px",
  fontWeight: 500,
  lineHeight: 1.45,
  padding: "12px 16px",
  borderRadius: "12px",
  fontSize: "15px",
  maxWidth: TOAST_MAX_WIDTH,
  color: "var(--toast-text)",
  background: "var(--toast-bg)",
  border: "1px solid var(--border-color)",
  borderLeft: `4px solid ${accentColor}`,
  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
});

const CustomToaster = () => {
  // While a modal dialog is open, the browser leaves the rest of the page inert and
  // behind it: the toasts go inside the top dialog, to be seen and read out.
  const topDialog = useSyncExternalStore(subscribeToOpenDialogs, getTopDialog, noDialogOnTheServer);
  const toaster = (
    <Toaster
      position={TOASTER_POSITION}
      containerStyle={{ top: `calc(var(--app-bar-height) + ${GAP_BELOW_THE_APP_BAR})` }}
      toastOptions={{
        style: toastStyle("var(--border-color)"),
        success: {
          style: toastStyle("var(--success-color)"),
          iconTheme: { primary: "var(--success-color)", secondary: "var(--white-color)" },
        },
        error: {
          style: toastStyle("var(--error-color)"),
          iconTheme: { primary: "var(--error-color)", secondary: "var(--white-color)" },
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
