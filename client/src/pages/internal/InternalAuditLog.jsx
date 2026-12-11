import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import { getRecentAuditLog } from "../../services/auditLog";
import { AUDIT_DESCRIPTIONS, describeEntry, humanizeAction } from "./auditEntryDescriptions";
import "./InternalAuditLog.scss";

const PAGE_SIZE = 50;
const SKELETON_ROWS = 8;

const InternalAuditLog = () => {
  const { t } = useTranslation();
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Discards a response if a newer request (e.g. the admin switched filters
  // again before this one resolved) has since been made.
  const latestRequestId = useRef(0);

  const loadEntries = (targetPage) => {
    const requestId = ++latestRequestId.current;
    setLoading(true);
    getRecentAuditLog({ limit: PAGE_SIZE, page: targetPage, action, dateFrom, dateTo })
      .then((res) => {
        if (requestId !== latestRequestId.current) return;
        setEntries((previous) => (targetPage === 1 ? res.entries : [...previous, ...res.entries]));
        setTotal(res.total);
        setPage(targetPage);
        setError(null);
      })
      .catch(() => { if (requestId === latestRequestId.current) setError("error"); })
      .finally(() => { if (requestId === latestRequestId.current) setLoading(false); });
  };

  useEffect(() => { loadEntries(1); }, [action, dateFrom, dateTo]); // eslint-disable-line react-hooks/exhaustive-deps -- back to page 1 on a new filter

  if (error) return <FeatureLoadState status={error} onRetry={() => loadEntries(1)} />;

  return (
    <section className="internal-audit-log">
      <div className="internal-audit-log__filters">
        <div className="internal-audit-log__filter">
          {t("admin.auditFilterActionLabel")}
          <SelectMenu
            variant="compact"
            ariaLabel={t("admin.auditFilterActionLabel")}
            options={[
              { value: "", label: t("admin.auditFilterAllActions") },
              ...Object.keys(AUDIT_DESCRIPTIONS).map((key) => ({ value: key, label: humanizeAction(key) })),
            ]}
            value={action}
            onChange={setAction}
          />
        </div>
        <label>
          {t("admin.auditFilterDateFromLabel")}
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label>
          {t("admin.auditFilterDateToLabel")}
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
      </div>

      {loading && entries.length === 0 ? (
        <ul className="internal-audit-log__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="internal-audit-log__row">
              <span className="skeleton skeleton--text internal-audit-log__description-skeleton" />
              <span className="skeleton skeleton--text internal-audit-log__date-skeleton" />
            </li>
          ))}
        </ul>
      ) : entries.length === 0 ? (
        <p className="internal-audit-log__empty">{t("admin.auditNoEntries")}</p>
      ) : (
        <>
          <ul className="internal-audit-log__list">
            {entries.map((entry) => (
              <li key={entry.id} className="internal-audit-log__row">
                <span className="internal-audit-log__description">{describeEntry(entry, t)}</span>
                <span className="internal-audit-log__date">{new Date(entry.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
          <div className="internal-audit-log__footer">
            <span>{t("admin.auditShowingCount", { shown: entries.length, total })}</span>
            {entries.length < total && (
              <button type="button" disabled={loading} onClick={() => loadEntries(page + 1)}>
                {t("admin.auditLoadMore")}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default InternalAuditLog;
