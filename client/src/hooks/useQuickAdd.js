import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// For a link to a tool that goes straight to adding something in it.
export const QUICK_ADD_STATE = Object.freeze({ quickAdd: true });

// Asked for once: the request is dropped from the history so going back does not open it again.
export const useQuickAdd = (onAdd, isReady = true) => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!location.state?.quickAdd || !isReady) return;
    onAdd();
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onAdd is a new function on every render
  }, [location, navigate, isReady]);
};
