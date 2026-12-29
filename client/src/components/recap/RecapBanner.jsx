import { IoChevronForward } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { recapYear } from "@tobeatraveller/shared";
import useRecapHasActivity from "../../hooks/useRecapHasActivity";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { recapPath } from "./recapPath";
import "./RecapBanner.scss";

// The way into the yearly recap, only while it's in season (December and
// January) and once the year has something in it: "your year is ready" over
// a year without trips or nights would lead to an empty recap. `source` says
// where it was opened from, for analytics.
const RecapBanner = ({ source }) => {
  const { t } = useTranslation();
  const year = recapYear();
  const hasActivity = useRecapHasActivity(useSelector(selectAuthUser)?.id);
  if (year === null || !hasActivity) return null;

  return (
    <Link to={recapPath(source)} className="recap-banner">
      <span className="recap-banner__text">
        <strong>{t("recap.title", { year })}</strong>
        <span>{t("recap.bannerText")}</span>
      </span>
      <span className="recap-banner__see">{t("recap.bannerSee")}</span>
      <IoChevronForward aria-hidden="true" />
    </Link>
  );
};

export default RecapBanner;
