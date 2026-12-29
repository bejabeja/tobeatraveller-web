import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

// Cut to a few lines, so a long text does not push the route itself down.
const TripDescription = ({ text }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [isCut, setIsCut] = useState(false);
  const textRef = useRef(null);

  useEffect(() => {
    if (expanded) return undefined;
    const checkCut = () => setIsCut(textRef.current.scrollHeight > textRef.current.clientHeight + 1);
    checkCut();
    window.addEventListener("resize", checkCut);
    return () => window.removeEventListener("resize", checkCut);
  }, [text, expanded]);

  return (
    <div className="itinerary__section itinerary__about">
      <h2 className="itinerary__section-title">{t("itinerary.aboutTrip")}</h2>
      <p ref={textRef} className={`itinerary__description${expanded ? "" : " itinerary__description--cut"}`}>{text}</p>
      {(isCut || expanded) && (
        <button type="button" className="btn btn--link" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
          {t(expanded ? "profile.aboutReadLess" : "profile.aboutReadMore")}
        </button>
      )}
    </div>
  );
};

export default TripDescription;
