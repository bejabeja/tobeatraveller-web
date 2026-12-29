import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoPeopleOutline } from "react-icons/io5";
import EmptyState from "../../components/emptyState/EmptyState";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SectionHeader from "../../components/sectionHeader/SectionHeader";
import { getReferralAdminOverview } from "../../services/referral";

const STAT_COUNT = 3;
const SKELETON_ROWS = 3;

const InternalReferrals = () => {
  const { t } = useTranslation();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    getReferralAdminOverview()
      .then((data) => { setOverview(data); setError(null); })
      .catch(() => setError("error"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (error) return <FeatureLoadState status={error} onRetry={load} />;
  if (loading) {
    return (
      <section className="internal-panel" role="status" aria-busy="true" aria-label={t("common.loading")}>
        <div className="internal-panel__stats">
          {Array.from({ length: STAT_COUNT }, (_, i) => (
            <div key={i} className="internal-panel__stat">
              <div className="skeleton internal-panel__skeleton internal-panel__skeleton--figure" />
              <div className="skeleton skeleton--text shorter" />
            </div>
          ))}
        </div>
        <SectionHeader title={t("admin.referralsTopReferrersTitle")} />
        <ul className="internal-panel__list">
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="internal-panel__row">
              <span className="skeleton skeleton--text internal-panel__skeleton internal-panel__skeleton--name" />
              <span className="skeleton skeleton--text internal-panel__skeleton internal-panel__skeleton--name" />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="internal-panel">
      <div className="internal-panel__stats">
        <div className="internal-panel__stat internal-panel__stat--main">
          <strong>{overview.totalReferrals}</strong>
          <span>{t("admin.referralsTotalInvited")}</span>
        </div>
        <div className="internal-panel__stat">
          <strong>{overview.totalRewarded}</strong>
          <span>{t("admin.referralsTotalRewarded")}</span>
        </div>
        {/* Not necessarily a problem on its own (healthy sharing looks the
            same as farming until it gets big), but a rising count here is the
            signal worth watching: see MONTHLY_REFERRAL_REWARD_LIMIT in
            referralService.js. */}
        <div className={`internal-panel__stat${overview.cappedCount > 0 ? " internal-panel__stat--warning" : ""}`}>
          <strong>{overview.cappedCount}</strong>
          <span>{t("admin.referralsCappedCount")}</span>
        </div>
      </div>

      <SectionHeader title={t("admin.referralsTopReferrersTitle")} />

      {overview.topReferrers.length === 0 ? (
        <EmptyState Icon={IoPeopleOutline} text={t("admin.referralsNoData")} />
      ) : (
        <ul className="internal-panel__list">
          {overview.topReferrers.map((row) => (
            <li key={row.referrer.id} className="internal-panel__row">
              <span className="internal-panel__name">@{row.referrer.username}</span>
              <span className="internal-panel__meta">
                {t("admin.referralsInvitedCount", { count: row.invited })}
                {" · "}
                {t("admin.referralsRewardedCount", { count: row.rewarded })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default InternalReferrals;
