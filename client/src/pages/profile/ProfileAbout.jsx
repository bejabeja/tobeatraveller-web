import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "./ProfileAbout.scss";

const ProfileAbout = ({ about }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const textRef = useRef(null);

  useEffect(() => {
    if (expanded) return;
    const el = textRef.current;
    if (!el) return;
    const checkClamped = () => setIsClamped(el.scrollHeight > el.clientHeight + 1);
    checkClamped();
    window.addEventListener("resize", checkClamped);
    return () => window.removeEventListener("resize", checkClamped);
  }, [about, expanded]);

  return (
    <div className="profile-about">
      <p
        ref={textRef}
        className={`profile-about__text${expanded ? "" : " profile-about__text--clamped"}`}
      >
        {about}
      </p>
      {(isClamped || expanded) && (
        <button
          type="button"
          className="profile-about__toggle"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? t("profile.aboutReadLess") : t("profile.aboutReadMore")}
        </button>
      )}
    </div>
  );
};

export default ProfileAbout;
