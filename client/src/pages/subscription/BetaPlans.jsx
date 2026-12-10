import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { preloadImg } from "../../utils/preloadImg";
import { subscriptionHeroImage } from "../../utils/constants/constants";
import PlanComparison from "./PlanComparison";
import "./Subscription.scss";

const BetaPlans = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("subscription.metaTitle"), description: t("subscription.metaDescription") });
  const [imageHeroLoaded, setImageHeroLoaded] = useState(false);

  useEffect(() => {
    preloadImg(subscriptionHeroImage, () => setImageHeroLoaded(true));
  }, []);

  return (
    <div className="subscription">
      {/* The same van photo as the page with the plans, so the beta does not look like a different site. */}
      <header className={`subscription__hero${imageHeroLoaded ? " loaded" : ""}`}>
        <div className="subscription__hero-overlay" />
        <div className="subscription__hero-content">
          <span className="subscription__beta-badge">{t("subscription.betaBadge")}</span>
          <h1 className="subscription__title">{t("subscription.betaTitle")}</h1>
          <p className="subscription__subtitle">{t("subscription.betaSubtitle")}</p>
        </div>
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
