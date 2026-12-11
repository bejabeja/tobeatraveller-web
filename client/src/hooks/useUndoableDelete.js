import { createElement, useCallback, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { userFacingError } from "@tobeatraveller/shared";
import UndoToast from "../components/undoToast/UndoToast";

export const UNDO_DELETE_WINDOW_MS = 5000;

// What is deleted leaves the list at once and is only deleted on the server once the
// chance to undo it is over, since the server has no way to bring it back.
export const useUndoableDelete = () => {
  const { t } = useTranslation();
  const pendingDeletes = useRef({}); // { [id]: { timeoutId, toastId, deleteOnLeaving, deleting } }

  // A timer is not cancelled by React on unmount: leaving the page deletes at once, so
  // what was deleted never comes back on the next visit nor is deleted on a page nobody sees.
  // The toast is global and would outlive the page, offering an undo that can no longer happen.
  useEffect(() => () => {
    Object.values(pendingDeletes.current).forEach(({ timeoutId, toastId, deleteOnLeaving, deleting }) => {
      toast.dismiss(toastId);
      if (deleting) return;
      clearTimeout(timeoutId);
      deleteOnLeaving();
    });
  }, []);

  const isPendingDelete = useCallback((id) => id in pendingDeletes.current, []);
  // Those the server still counts: the delete of the others is already on its way.
  const notYetDeletedCount = useCallback(
    () => Object.values(pendingDeletes.current).filter(({ deleting }) => !deleting).length,
    []
  );

  const scheduleDelete = ({ id, message, errorMessage, deleteOnServer, restore, onDeleted }) => {
    const toastId = `delete-${id}`;

    const undo = () => {
      const pending = pendingDeletes.current[id];
      if (!pending || pending.deleting) return;
      clearTimeout(pending.timeoutId);
      delete pendingDeletes.current[id];
      toast.dismiss(toastId);
      restore();
    };

    const showError = (error) => toast.error(userFacingError(t, error, errorMessage));
    // Still pending until the server answers, so a reload meanwhile does not bring it back;
    // the toast goes away since a hovered toast stays past its duration and undo is over.
    const deleteNow = () => {
      pendingDeletes.current[id].deleting = true;
      toast.dismiss(toastId);
      return deleteOnServer().then(() => {
        delete pendingDeletes.current[id];
        onDeleted?.();
      }, (error) => {
        delete pendingDeletes.current[id];
        restore();
        showError(error);
      });
    };
    const deleteOnLeaving = () => deleteOnServer().catch(showError);

    toast.custom(
      createElement(UndoToast, { message, undoLabel: t("common.undo"), onUndo: undo }),
      { id: toastId, duration: UNDO_DELETE_WINDOW_MS }
    );
    pendingDeletes.current[id] = {
      timeoutId: setTimeout(deleteNow, UNDO_DELETE_WINDOW_MS), toastId, deleteOnLeaving, deleting: false,
    };
  };

  return { scheduleDelete, isPendingDelete, notYetDeletedCount };
};

// Back where it was, so undoing does not move it to the end of the list.
export const putBack = (list, item, index) => [...list.slice(0, index), item, ...list.slice(index)];
