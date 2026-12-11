import { useState } from "react";

// A form in a dialog closes with a stray click outside or the Escape key: with something
// written, it asks first instead of throwing it away.
export const useDiscardConfirmation = (hasUnsavedChanges, onClose) => {
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const requestClose = () => {
    if (hasUnsavedChanges) setConfirmingDiscard(true);
    else onClose();
  };

  return {
    requestClose,
    confirmingDiscard,
    keepEditing: () => setConfirmingDiscard(false),
  };
};
