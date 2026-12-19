import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { preloadImg } from "../../utils/preloadImg";
import { heroImage } from "../../utils/constants/constants";
import FeatureShowcase from "../../components/featureShowcase/FeatureShowcase";
import "./Subscription.scss";

const BetaPlans = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("subscription.betaMetaTitle"), description: t("subscription.metaDescription") });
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
          {/* Only "free, all included" while nothing is charged: no prices or limits, which confused
              whoever came from the campaign. The prices come back weeks before anything is charged. */}
          <p className="subscription__beta-founder">{t("subscription.betaFounderPerk")}</p>
        </div>
      </header>

      <div className="section__container">
        <FeatureShowcase />
      </div>

      <p className="subscription__help section__container">
        {t("subscription.betaHelpText")} <Link to="/contact">{t("subscription.helpLink")}</Link>
      </p>
    </div>
  );
};

export default BetaPlans;
