import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { countryFlag, countryName } from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SectionHeader from "../../components/sectionHeader/SectionHeader";
import { getSignupBreakdown } from "../../services/users";

const SKELETON_ROWS = 3;
const MISSING_CAMPAIGN_PART = "-";

const BreakdownTable = ({ title, rows, recentDays, labelOf, cellOf = (row, column) => row[column] }) => {
  const { t } = useTranslation();

  return (
    <section className="internal-panel__section">
      <SectionHeader title={title} />
      <div className="internal-panel__table-box">
        <table className="internal-panel__table">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">{t("admin.signupsTotal")}</th>
              <th scope="col">
                {recentDays ? t("admin.signupsRecent", { count: recentDays }) : <span className="skeleton skeleton--text internal-panel__skeleton" />}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{labelOf(row)}</th>
                <td>{cellOf(row, "total")}</td>
                <td>{cellOf(row, "recent")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const InternalSignups = () => {
  const { t, i18n } = useTranslation();
  const [breakdown, setBreakdown] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    getSignupBreakdown()
      .then((data) => { setBreakdown(data); setError(null); })
      .catch(() => setError("error"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (error) return <FeatureLoadState status={error} onRetry={load} />;
  // The same tables with their titles while the counts arrive; how many days are recent comes with them.
  if (loading) {
    const skeletonRows = Array.from({ length: SKELETON_ROWS }, (_, i) => ({ key: i }));
    const skeletonCell = () => <span className="skeleton skeleton--text internal-panel__skeleton" />;
    return (
      <div className="internal-panel" role="status" aria-busy="true" aria-label={t("common.loading")}>
        <p className="internal-panel__intro">{t("admin.signupsIntro")}</p>
        <BreakdownTable title={t("admin.signupsByCountry")} rows={skeletonRows} labelOf={skeletonCell} cellOf={skeletonCell} />
        <BreakdownTable title={t("admin.signupsByDevice")} rows={skeletonRows} labelOf={skeletonCell} cellOf={skeletonCell} />
        <BreakdownTable title={t("admin.signupsByCampaign")} rows={skeletonRows} labelOf={skeletonCell} cellOf={skeletonCell} />
      </div>
    );
  }

  const countryLabel = ({ countryCode }) => (countryCode
    ? `${countryFlag(countryCode)} ${countryName(countryCode, i18n.language)}`
    : t("admin.signupsUnknownCountry"));

  // Every part keeps its place, empty or not, so two different campaigns never read the same.
  const campaignLabel = ({ source, medium, campaign }) => {
    const parts = [source, medium, campaign];
    return parts.some(Boolean) ? parts.map((part) => part || MISSING_CAMPAIGN_PART).join(" / ") : t("admin.signupsNoCampaign");
  };

  return (
    <div className="internal-panel">
      <p className="internal-panel__intro">{t("admin.signupsIntro")}</p>
      <BreakdownTable
        title={t("admin.signupsByCountry")}
        rows={breakdown.countries.map((row) => ({ ...row, key: row.countryCode ?? "unknown" }))}
        recentDays={breakdown.recentDays}
        labelOf={countryLabel}
      />
      <BreakdownTable
        title={t("admin.signupsByDevice")}
        rows={breakdown.devices.map((row) => ({ ...row, key: row.device }))}
        recentDays={breakdown.recentDays}
        labelOf={({ device }) => t(`admin.signupDevices.${device}`)}
      />
      <BreakdownTable
        title={t("admin.signupsByCampaign")}
        rows={breakdown.campaigns.map((row) => ({ ...row, key: JSON.stringify([row.source, row.medium, row.campaign]) }))}
        recentDays={breakdown.recentDays}
        labelOf={campaignLabel}
      />
    </div>
  );
};

export default InternalSignups;
