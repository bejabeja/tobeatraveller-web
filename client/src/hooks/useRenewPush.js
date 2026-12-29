import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { renewPush } from "../utils/webPush";

// Best effort: the next visit tries again.
export const useRenewPush = (userId) => {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage;

  useEffect(() => {
    if (!userId || !language) return;
    renewPush(language).catch(() => {});
  }, [userId, language]);
};
