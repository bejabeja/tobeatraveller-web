import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { countryFlag, countryName } from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import LoadError from "../../components/loadError/LoadError";
import SectionHeader from "../../components/sectionHeader/SectionHeader";
import { getSiteVisits } from "../../services/siteVisits";

const READY = "ready";
const MESSAGE_KEYS = { not_configured: "admin.visitsNotConfigured", refused: "admin.visitsRefused" };
// What Vercel calls the rows that did not fit.
const OTHERS = "Others";
const COUNTRY_CODE = /^[A-Z]{2}$/;

const sumOf = (rows, column) => rows.reduce((sum, row) => sum + row[column], 0);

const VisitsTable = ({ title, headings, rows }) => (
  <section className="internal-panel__section">
    <SectionHeader title={title} />
    <div className="internal-panel__table-box">
      <table className="internal-panel__table">
        <thead>
          <tr>
            <th scope="col" />
            {headings.map((heading) => <th key={heading} scope="col">{heading}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, label, values }) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              {values.map((value, index) => <td key={headings[index]}>{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);

const InternalVisits = () => {
  const { t, i18n } = useTranslation();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    getSiteVisits()
      .then((data) => { setReport(data); setError(null); })
      .catch(() => setError("error"))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) {
    return <div className="internal-panel" role="status" aria-busy="true" aria-label={t("common.loading")} />;
  }
  if (error) return <FeatureLoadState status={error} onRetry={load} />;
  if (report.status !== READY) return <LoadError message={t(MESSAGE_KEYS[report.status])} onRetry={load} />;

  const { days, referrers, countries, devices } = report;
  // They are days in UTC: read in the time zone of the reader, some would show as the one before.
  const dayFormat = new Intl.DateTimeFormat(i18n.language, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const visitors = t("admin.visitsVisitors");

  const nameOf = (name, nameless, known = (value) => value) => {
    if (!name) return nameless;
    return name === OTHERS ? t("admin.visitsOthers") : known(name);
  };
  const countryLabel = (code) => (COUNTRY_CODE.test(code) ? `${countryFlag(code)} ${countryName(code, i18n.language)}` : code);
  const deviceLabel = (device) => t(`admin.visitsDevices.${device.toLowerCase()}`, { defaultValue: device });
  const namedRows = (rows, labelOf) => rows.map((row) => ({ key: row.name ?? "", label: labelOf(row.name), values: [row.visitors] }));

  return (
    <div className="internal-panel">
      <p className="internal-panel__intro">{t("admin.visitsIntro")}</p>
      <VisitsTable
        title={t("admin.signupsRecent", { count: days.length })}
        headings={[visitors, t("admin.visitsSignups")]}
        rows={[
          { key: "total", label: t("admin.signupsTotal"), values: [sumOf(days, "visitors"), sumOf(days, "signups")] },
          ...days.map(({ day, visitors: count, signups }) => ({ key: day, label: dayFormat.format(new Date(day)), values: [count, signups] })),
        ]}
      />
      {referrers.length > 0 && (
        <VisitsTable title={t("admin.visitsByReferrer")} headings={[visitors]} rows={namedRows(referrers, (name) => nameOf(name, t("admin.visitsDirect")))} />
      )}
      {countries.length > 0 && (
        <VisitsTable title={t("admin.signupsByCountry")} headings={[visitors]} rows={namedRows(countries, (name) => nameOf(name, t("admin.signupsUnknownCountry"), countryLabel))} />
      )}
      {devices.length > 0 && (
        <VisitsTable title={t("admin.signupsByDevice")} headings={[visitors]} rows={namedRows(devices, (name) => nameOf(name, t("admin.visitsUnknownDevice"), deviceLabel))} />
      )}
    </div>
  );
};

export default InternalVisits;
