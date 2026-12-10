import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import PlanComparison from "./PlanComparison";
import "./Subscription.scss";

const BetaPlans = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("subscription.metaTitle"), description: t("subscription.metaDescription") });

  return (
    <div className="subscription">
      <header className="subscription__beta-header section__container">
        <span className="subscription__beta-badge">{t("subscription.betaBadge")}</span>
        <h1 className="subscription__beta-title">{t("subscription.betaTitle")}</h1>
        <p className="subscription__beta-subtitle">{t("subscription.betaSubtitle")}</p>
      </header>

      <section className="subscription__compare-section section__container">
        <h2 className="subscription__features-title">{t("subscription.betaCompareTitle")}</h2>
        <p className="subscription__features-subtitle">{t("subscription.betaCompareSubtitle")}</p>
        <PlanComparison t={t} />
        <p className="subscription__beta-note">{t("subscription.betaKeepNote")}</p>
      </section>

      <p className="subscription__help section__container">
        {t("subscription.helpText")} <Link to="/contact">{t("subscription.helpLink")}</Link>
      </p>
    </div>
  );
};

export default BetaPlans;
