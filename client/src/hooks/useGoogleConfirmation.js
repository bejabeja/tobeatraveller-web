import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { GOOGLE_RESULT_PARAM, GOOGLE_RESULTS } from "../services/auth";

// Which dialog to open again once back from confirming with Google.
export const REOPEN_PARAM = "open";
// As long as the API takes the confirmation (GOOGLE_IDENTITY_CONFIRMATION_LIFETIME_MS); kept for
// the tab, so reloading the page does not ask for it again.
const CONFIRMATION_LIFETIME_MS = 5 * 60 * 1000;
const STORAGE_KEY = "googleConfirmed";

// Until when the account has it; another account signed in later on the same tab has nothing.
const readConfirmedUntil = (userId) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return saved?.userId === userId ? Number(saved.until) || 0 : 0;
  } catch {
    return 0;
  }
};

// For an account made with Google that has no password: whether Google has just confirmed who
// they are. `onReturn` gets the dialog the confirmation was asked from, to open it again.
export const useGoogleConfirmation = (userId, onReturn) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const result = searchParams.get(GOOGLE_RESULT_PARAM);
  const reopen = searchParams.get(REOPEN_PARAM);
  const [confirmedUntil, setConfirmedUntil] = useState(() => readConfirmedUntil(userId));
  const handledResultRef = useRef(null);

  // Said once, even where React runs the effect twice (development), and the marks leave the address.
  useEffect(() => {
    if (!result || handledResultRef.current === result) return;
    handledResultRef.current = result;
    if (result === GOOGLE_RESULTS.confirmed) {
      const until = Date.now() + CONFIRMATION_LIFETIME_MS;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, until }));
      setConfirmedUntil(until);
      toast.success(t("editProfile.confirmedWithGoogle"));
    } else if (result === GOOGLE_RESULTS.failed) {
      toast.error(t("editProfile.googleConfirmFailed"));
    }
    if (reopen) onReturn(reopen);
    setSearchParams((params) => {
      params.delete(GOOGLE_RESULT_PARAM);
      params.delete(REOPEN_PARAM);
      return params;
    }, { replace: true });
  }, [result, reopen, setSearchParams, t, userId, onReturn]);

  const forget = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setConfirmedUntil(0);
  }, []);

  return { isConfirmed: confirmedUntil > Date.now(), forget };
};
