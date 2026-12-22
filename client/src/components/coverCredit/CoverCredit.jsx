import { useTranslation } from "react-i18next";
import { coverPhotoCredit } from "@tobeatraveller/shared";
import "./CoverCredit.scss";

const CoverCredit = ({ credit }) => {
  const { t } = useTranslation();
  const shown = coverPhotoCredit(credit);
  if (!shown) return null;

  return (
    <a className="cover-credit" href={shown.sourceUrl} target="_blank" rel="noopener noreferrer">
      {t("itinerary.coverCredit", { credit: shown.who })}
    </a>
  );
};

export default CoverCredit;
