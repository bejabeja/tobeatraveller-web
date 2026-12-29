import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EXPLORE_PATH, EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState";
import "../../components/segments/Segments.scss";

const optionClassName = ({ isActive }) => `segments__option${isActive ? " segments__option--selected" : ""}`;

const ExploreTabs = () => {
  const { t } = useTranslation();

  return (
    <nav className="segments explore-tabs" aria-label={t("nav.explore")}>
      <NavLink to={EXPLORE_PATH} end className={optionClassName}>{t("explore.routesTab")}</NavLink>
      <NavLink to={EXPLORE_PEOPLE_PATH} className={optionClassName}>{t("explore.peopleTab")}</NavLink>
    </nav>
  );
};

export default ExploreTabs;
