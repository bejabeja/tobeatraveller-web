import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { selectIsAuthenticated } from "../store/auth/authSelectors";
import { forgetToSave, rememberToSave, takeToSave } from "../utils/pendingSave";

// Saving something made without an account: it asks for one and, once back with it, saves by itself.
export const useSaveWithAccount = (what, onSave) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [isJoining, setIsJoining] = useState(false);

  const save = () => {
    if (isAuthenticated) {
      onSave();
      return;
    }
    rememberToSave(what);
    setIsJoining(true);
  };

  const stopJoining = () => {
    forgetToSave();
    setIsJoining(false);
  };

  useEffect(() => {
    if (isAuthenticated && takeToSave(what)) onSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arriving with an account: onSave is a new function on every render
  }, [isAuthenticated, what]);

  return { isAuthenticated, isJoining, save, stopJoining };
};
