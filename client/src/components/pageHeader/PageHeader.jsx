import { IoChevronBackOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useGoBack } from "../../hooks/useGoBack";
import "./PageHeader.scss";

// The top of a page that is one step further in: the way back, its title and what it is for.
const PageHeader = ({ title, subtitle, backTo }) => {
  const { t } = useTranslation();
  const goBack = useGoBack(backTo);

  return (
    <header className="page-header">
      <button type="button" className="page-header__back" onClick={goBack} aria-label={t("common.back")}>
        <IoChevronBackOutline aria-hidden="true" />
      </button>
      <h1 className="page-header__title">{title}</h1>
      {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
    </header>
  );
};

export default PageHeader;
