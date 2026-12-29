import { useCallback } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useIsPhone } from "./useScreen";

// The phone's own way of sharing where there is one; the link copied everywhere else.
export const useShareLink = () => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();

  return useCallback(async ({ title, url }) => {
    if (isPhone && navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch (error) {
        // Closing the phone's own sheet is not a failure.
        if (error?.name !== "AbortError") toast.error(t("itinerary.couldntShareLink"));
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("itinerary.linkCopied"));
    } catch {
      toast.error(t("itinerary.couldntCopyLink"));
    }
  }, [isPhone, t]);
};
