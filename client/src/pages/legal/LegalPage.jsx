import { Children } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";
import "./Legal.scss";

const DOCUMENTS = [
  { to: "/terms", labelKey: "legal.terms" },
  { to: "/privacy-policy", labelKey: "legal.privacy" },
];

const sectionId = (index) => `section-${index + 1}`;

export const Section = ({ id, title, children }) => (
  <section id={id} className="legal__section">
    <h2 className="legal__section-title">{title}</h2>
    <div className="legal__section-body">{children}</div>
  </section>
);

// The two legal texts, one tab each. Its children are the `Section`s, which also make the index.
const LegalPage = ({ updatedOn, children }) => {
  const { t } = useTranslation();
  const sections = Children.toArray(children);

  return (
    <div className="legal section__container">
      <header>
        <h1 className="legal__title">{t("legal.title")}</h1>
        <p className="legal__meta">{updatedOn}</p>
      </header>

      <nav className="legal__tabs" aria-label={t("legal.title")}>
        {DOCUMENTS.map(({ to, labelKey }) => (
          <NavLink key={to} to={to} replace className={({ isActive }) => `legal__tab${isActive ? " legal__tab--active" : ""}`}>
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>

      <nav aria-labelledby="legal-index">
        <p id="legal-index" className="legal__section-title">{t("legal.index")}</p>
        <ul className="legal__index">
          {sections.map(({ props }, index) => (
            <li key={sectionId(index)}><a href={`#${sectionId(index)}`}>{props.title}</a></li>
          ))}
        </ul>
      </nav>

      {sections.map(({ props }, index) => <Section key={sectionId(index)} {...props} id={sectionId(index)} />)}
    </div>
  );
};

export default LegalPage;
