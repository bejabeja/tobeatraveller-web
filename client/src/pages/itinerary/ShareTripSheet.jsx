import toast from "react-hot-toast";
import { IoEllipsisHorizontal, IoLinkOutline, IoLogoWhatsapp } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { formatNumber, tripDays, tripTotalKm } from "@tobeatraveller/shared";
import Sheet from "../../components/sheet/Sheet";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_SHARE_METHODS } from "../../utils/analyticsEvents";
import TripPreview from "./TripPreview";
import "./ShareTripSheet.scss";

const whatsAppUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

// How the link will look where it is pasted, and the ways to send it.
const ShareTripSheet = ({ itinerary, source, onClose }) => {
  const { t, i18n } = useTranslation();
  const { title } = itinerary;
  const url = `${window.location.origin}/itinerary/${itinerary.id}`;
  const km = tripTotalKm(tripDays(itinerary.places));
  const detail = [
    window.location.hostname,
    t("itineraryForm.dayCount", { count: itinerary.tripTotalDays }),
    km && t("itinerary.kmShort", { km: formatNumber(km, i18n.language) }),
  ].filter(Boolean).join(" · ");

  const finish = (method) => {
    trackEvent(ANALYTICS_EVENTS.TRIP_SHARED, { source, method });
    onClose();
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("itinerary.linkCopied"));
      finish(TRIP_SHARE_METHODS.COPY);
    } catch {
      toast.error(t("itinerary.couldntCopyLink"));
    }
  };
  const openPhoneSheet = async () => {
    try {
      await navigator.share({ title, url });
      finish(TRIP_SHARE_METHODS.NATIVE);
    } catch (error) {
      // Closing the phone's own sheet is not a failure.
      if (error?.name !== "AbortError") toast.error(t("itinerary.couldntShareLink"));
    }
  };

  return (
    <Sheet title={t("itinerary.shareTrip")} onClose={onClose}>
      <TripPreview itinerary={itinerary} detail={detail} />
      <p className="share-trip__hint">{t("itinerary.sharePreviewHint")}</p>
      <div className="share-trip__ways">
        <a className="share-trip__way" href={whatsAppUrl(`${title} ${url}`)} target="_blank" rel="noopener noreferrer" onClick={() => finish(TRIP_SHARE_METHODS.WHATSAPP)}>
          <span className="share-trip__icon"><IoLogoWhatsapp aria-hidden="true" /></span> WhatsApp
        </a>
        <button type="button" className="share-trip__way" onClick={copyLink}>
          <span className="share-trip__icon"><IoLinkOutline aria-hidden="true" /></span> {t("itinerary.copyLink")}
        </button>
        {navigator.share && (
          <button type="button" className="share-trip__way" onClick={openPhoneSheet}>
            <span className="share-trip__icon"><IoEllipsisHorizontal aria-hidden="true" /></span> {t("itinerary.shareMore")}
          </button>
        )}
      </div>
    </Sheet>
  );
};

export default ShareTripSheet;
