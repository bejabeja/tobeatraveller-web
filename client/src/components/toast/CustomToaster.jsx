import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Toaster } from "react-hot-toast";
import { getTopDialog, subscribeToOpenDialogs } from "../dialog/openDialogs";

const noDialogOnTheServer = () => null;

const GAP_BELOW_THE_APP_BAR = "0.75rem";

// At the top, under the bar: at the bottom the toast covered the button to save or to try
// again (the diary's, "Create trip"'s), on a wide screen as on a phone.
const TOASTER_POSITION = "top-center";

// An error in the colour of the errors under a field, so every error looks the same; the rest
// light as well, the messages with an undo button included.
const toastStyle = (color, background, border = color) => ({
  display: "flex",
  alignItems: "center",
  fontWeight: 600,
  padding: "12px 20px",
  borderRadius: "8px",
  fontSize: "15px",
  width: "fit-content",
  color,
  background,
  border: `1px solid ${border}`,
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
        style: toastStyle("var(--toast-text)", "var(--toast-bg)", "var(--border-color)"),
        success: {
          style: toastStyle("var(--success-color)", "var(--success-light)"),
          iconTheme: { primary: "var(--success-color)", secondary: "var(--white-color)" },
        },
        error: {
          style: toastStyle("var(--error-color)", "var(--error-light)"),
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
