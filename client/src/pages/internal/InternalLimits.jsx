import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import { getLimitPressure } from "../../services/users";
import "./InternalSignups.scss";

const InternalLimits = () => {
  const { t } = useTranslation();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    getLimitPressure()
      .then((data) => { setReport(data); setError(null); })
      .catch(() => setError("error"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (error) return <FeatureLoadState status={error} onRetry={load} />;
  if (loading) {
    return <div className="internal-signups" role="status" aria-busy="true" aria-label={t("common.loading")} />;
  }

  return (
    <div className="internal-signups">
      <p className="internal-signups__intro">{t("admin.limitPressureIntro")}</p>
      <p className="internal-signups__intro">{t("admin.limitPressureMembers", { count: report.members })}</p>
      <table className="internal-signups__table">
        <thead>
          <tr>
            <th scope="col">{t("admin.limitPressureTool")}</th>
            <th scope="col">{t("admin.limitPressureLimit")}</th>
            <th scope="col">{t("admin.limitPressureWithAny")}</th>
            <th scope="col">{t("admin.limitPressureAtLimit")}</th>
          </tr>
        </thead>
        <tbody>
          {report.features.map(({ feature, limit, usersWithAny, usersAtLimit }) => (
            <tr key={feature}>
              <th scope="row">{t(`admin.limitPressureFeatures.${feature}`)}</th>
              <td>{limit}</td>
              <td>{usersWithAny}</td>
              <td>{usersAtLimit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default InternalLimits;
