import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import PageHeader from "../../components/pageHeader/PageHeader";
import { usePageMeta } from "../../hooks/usePageMeta";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import "./BetaPlans.scss";

// Only "free, all included" while nothing is charged: no prices or limits, which confused whoever
// came from the campaign. The prices come back weeks before anything is charged.
const BetaPlans = () => {
  const { t } = useTranslation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  usePageMeta({ title: t("subscription.betaMetaTitle"), description: t("subscription.metaDescription") });

  return (
    <div className="beta-plans inner-page section__container">
      <PageHeader title={t("settings.plans")} subtitle={t("subscription.betaOpen")} backTo="/" />

      <section className="beta-plans__now">
        <p className="beta-plans__label">{t("subscription.betaNow")}</p>
        <h2 className="beta-plans__title">{t("subscription.betaAllFree")}</h2>
        <p>{t("subscription.betaIncluded")}</p>
        {!isAuthenticated && <Link to="/register" className="btn btn--primary beta-plans__join">{t("nav.joinFree")}</Link>}
      </section>

      <section className="beta-plans__later">
        <h2 className="beta-plans__later-title">{t("subscription.betaLaterTitle")}</h2>
        <p>{t("subscription.betaLaterText")}</p>
        <p>{t("subscription.betaFounderPerk")}</p>
      </section>

      <p className="beta-plans__help">
        {t("subscription.betaHelpText")} <Link to="/contact">{t("subscription.helpLink")}</Link>
      </p>
    </div>
  );
};

export default BetaPlans;
