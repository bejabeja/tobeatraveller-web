import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { PLAN_PRICE_PREVIEW, PLANS_LAUNCH_YEAR, userFacingError } from "@tobeatraveller/shared";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { createPortalSession } from "../../services/subscription";
import { preloadImg } from "../../utils/preloadImg";
import { heroImage } from "../../utils/constants/constants";
import PlanComparison from "./PlanComparison";
import "./Subscription.scss";

const BetaPlans = ({ canManageSubscription = false }) => {
  const { t } = useTranslation();
  const [loadingPortal, setLoadingPortal] = useState(false);
  usePageMeta({ title: t("subscription.metaTitle"), description: t("subscription.metaDescription") });
  const [imageHeroLoaded, setImageHeroLoaded] = useState(false);

  useEffect(() => {
    preloadImg(heroImage, () => setImageHeroLoaded(true));
  }, []);

  const openSubscriptionPortal = async () => {
    setLoadingPortal(true);
    try {
      const { url } = await createPortalSession();
      window.location.href = url;
    } catch (error) {
      toast.error(userFacingError(t, error, t("subscription.portalErrorToast")));
      setLoadingPortal(false);
    }
  };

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

      {canManageSubscription && (
        <section className="subscription__beta-manage section__container">
          <button type="button" className="btn btn--secondary" disabled={loadingPortal} onClick={openSubscriptionPortal}>
            {loadingPortal ? t("subscription.ctaLoading") : t("subscription.manageLink")}
          </button>
          <p className="subscription__manage-hint">{t("subscription.manageHint")}</p>
        </section>
      )}

      <section className="subscription__beta-prices section__container">
        <h2 className="subscription__features-title">{t("subscription.betaPricesTitle")}</h2>
        <p className="subscription__features-subtitle">{t("subscription.betaPricesSubtitle")}</p>
        <div className="subscription__plans">
          {PLAN_PRICE_PREVIEW.map((plan) => (
            <div key={plan.id} className="subscription__plan subscription__plan--visible">
              <span className="subscription__plan-badge">{t("subscription.betaComingIn", { year: PLANS_LAUNCH_YEAR })}</span>
              <p className="subscription__plan-name">{t(plan.nameKey)}</p>
              <p className="subscription__price">
                <span className="subscription__price-amount">{t(plan.priceKey)}</span>
                <span className="subscription__price-period">{t(plan.periodKey)}</span>
              </p>
              {plan.perMonthKey && <p className="subscription__price-equivalent">{t(plan.perMonthKey)}</p>}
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
        {t("subscription.helpText")} <Link to="/contact">{t("subscription.helpLink")}</Link>
      </p>
    </div>
  );
};

export default BetaPlans;
