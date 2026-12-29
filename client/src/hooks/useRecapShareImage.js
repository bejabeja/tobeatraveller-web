import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { passportUrl, summarizeRecapForSharing } from "@tobeatraveller/shared";
import { cardFigures, cardLongestTrip } from "../utils/recapStory";
import { useReferralCode } from "./useReferralCode";
import { createRecapShareImage } from "../utils/recapShareImage";

const EMPTY_IMAGE = { blob: null, previewUrl: null };

// The recap's share image: figures and the longest trip, with what only the
// owner sees just when `includePrivate`. Its link
// leads to the owner's passport, crediting them with any sign-up.
export const useRecapShareImage = (recap, owner, enabled, { includePrivate = false } = {}) => {
  const { t } = useTranslation();
  const referral = useReferralCode(enabled);
  const [image, setImage] = useState(EMPTY_IMAGE);
  const [error, setError] = useState(false);
  const url = owner ? passportUrl(window.location.origin, owner.id, referral.code) : null;

  useEffect(() => {
    setImage(EMPTY_IMAGE);
    setError(false);
    if (!enabled || !recap?.hasActivity || !owner) return undefined;
    let cancelled = false;
    let previewUrl = null;

    const summary = summarizeRecapForSharing(recap, owner.username, { includePrivate });
    const longestTrip = cardLongestTrip(recap, { includePrivate });
    createRecapShareImage({
      title: t("recap.shareKicker", { year: summary.year }),
      figures: cardFigures(summary).map(({ labelKey, value }) => ({ value, label: t(labelKey, { count: value }) })),
      longestTrip: longestTrip && {
        label: t("recap.longestTripLabel"),
        text: `${longestTrip.title} · ${t("recap.days", { count: longestTrip.days })}`,
      },
      signature: `@${owner.username} · ${window.location.host}`,
    })
      .then((blob) => {
        if (cancelled) return;
        previewUrl = URL.createObjectURL(blob);
        setImage({ blob, previewUrl });
      })
      .catch(() => { if (!cancelled) setError(true); });

    return () => {
      cancelled = true;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [enabled, recap, owner, includePrivate, t]);

  return {
    ...image,
    url,
    loading: enabled && ((!image.blob && !error) || !referral.settled),
    error,
  };
};
