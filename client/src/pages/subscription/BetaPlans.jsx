import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PLAN_PRICE_PREVIEW, PLANS_LAUNCH_YEAR } from "@tobeatraveller/shared";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { preloadImg } from "../../utils/preloadImg";
import { heroImage } from "../../utils/constants/constants";
import PlanComparison from "./PlanComparison";
import "./Subscription.scss";

const BetaPlans = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("subscription.metaTitle"), description: t("subscription.metaDescription") });
  const [imageHeroLoaded, setImageHeroLoaded] = useState(false);

  useEffect(() => {
    preloadImg(heroImage, () => setImageHeroLoaded(true));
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

      <section className="subscription__beta-prices section__container">
        <h2 className="subscription__features-title">{t("subscription.betaPricesTitle")}</h2>
        <p className="subscription__features-subtitle">{t("subscription.betaPricesSubtitle")}</p>
        <div className="subscription__plans">
          {PLAN_PRICE_PREVIEW.map((plan) => (
            <div key={plan.id} className={`subscription__plan subscription__plan--visible${plan.highlighted ? " subscription__plan--highlighted" : ""}`}>
              <span className="subscription__plan-badge">{plan.badgeKey ? t(plan.badgeKey) : t("subscription.betaComingIn", { year: PLANS_LAUNCH_YEAR })}</span>
              <p className="subscription__plan-name">{t(plan.nameKey)}</p>
              <p className="subscription__price">
                <span className="subscription__price-amount">{t(plan.priceKey)}</span>
                <span className="subscription__price-period">{t(plan.periodKey)}</span>
              </p>
              {plan.noteKey && <p className="subscription__price-equivalent">{t(plan.noteKey)}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="subscription__compare-section section__container">
        <h2 className="subscription__features-title">{t("subscription.betaCompareTitle")}</h2>
        <p className="subscription__features-subtitle">{t("subscription.betaCompareSubtitle")}</p>
        <PlanComparison t={t} />
        <p className="subscription__beta-note">{t("subscription.betaKeepNote")}</p>
      </section>

      <p className="subscription__help section__container">
        {t("subscription.betaHelpText")} <Link to="/contact">{t("subscription.helpLink")}</Link>
      </p>
    </div>
  );
};

export default BetaPlans;
