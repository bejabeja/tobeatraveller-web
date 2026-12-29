import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoTimeOutline } from "react-icons/io5";
import EmptyState from "../../components/emptyState/EmptyState";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import LoadingButton from "../../components/LoadingButton";
import { getRecentAuditLog } from "../../services/auditLog";
import { AUDIT_DESCRIPTIONS, describeEntry, humanizeAction } from "./auditEntryDescriptions";
import "../../components/form/InputForm.scss";
import { PANEL_DATE_TIME } from "./panelDateTime";

const PAGE_SIZE = 50;
const SKELETON_ROWS = 8;

const InternalAuditLog = () => {
  const { t, i18n } = useTranslation();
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
      .catch(() => {
        if (requestId !== latestRequestId.current) return;
        // What is already on screen stays, with its button to try again.
        if (targetPage === 1) setError("error");
        else toast.error(t("lifeDiary.loadMoreError"));
      })
      .finally(() => { if (requestId === latestRequestId.current) setLoading(false); });
  };

  useEffect(() => { loadEntries(1); }, [action, dateFrom, dateTo]); // eslint-disable-line react-hooks/exhaustive-deps -- back to page 1 on a new filter

  const isFiltered = Boolean(action || dateFrom || dateTo);
  const clearFilters = () => {
    setAction("");
    setDateFrom("");
    setDateTo("");
  };

  if (error) return <FeatureLoadState status={error} onRetry={() => loadEntries(1)} />;

  return (
    <section className="internal-panel">
      <div className="internal-panel__filters">
        <div className="input">
          <span className="input__label">{t("admin.auditFilterActionLabel")}</span>
          <SelectMenu
            ariaLabel={t("admin.auditFilterActionLabel")}
            options={[
              { value: "", label: t("admin.auditFilterAllActions") },
              ...Object.keys(AUDIT_DESCRIPTIONS).map((key) => ({ value: key, label: humanizeAction(key) })),
            ]}
            value={action}
            onChange={setAction}
          />
        </div>
        <label className="input">
          <span className="input__label">{t("admin.auditFilterDateFromLabel")}</span>
          <input type="date" className="input__field" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label className="input">
          <span className="input__label">{t("admin.auditFilterDateToLabel")}</span>
          <input type="date" className="input__field" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
      </div>

      {loading && entries.length === 0 ? (
        <ul className="internal-panel__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="internal-panel__row">
              <span className="skeleton skeleton--text internal-panel__skeleton internal-panel__skeleton--line" />
              <span className="skeleton skeleton--text internal-panel__skeleton" />
            </li>
          ))}
        </ul>
      ) : entries.length === 0 ? (
        <EmptyState Icon={IoTimeOutline} text={t("admin.auditNoEntries")}>
          {isFiltered && (
            <button type="button" className="btn btn--secondary" onClick={clearFilters}>{t("explore.clearFiltersLink")}</button>
          )}
        </EmptyState>
      ) : (
        <>
          <ul className="internal-panel__list">
            {entries.map((entry) => (
              <li key={entry.id} className="internal-panel__row">
                <span>{describeEntry(entry, t)}</span>
                <time className="internal-panel__meta" dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString(i18n.language, PANEL_DATE_TIME)}</time>
              </li>
            ))}
          </ul>
          <div className="internal-panel__more">
            <span className="internal-panel__meta">{t("admin.auditShowingCount", { shown: entries.length, total })}</span>
            {entries.length < total && (
              <LoadingButton isLoading={loading} onClick={() => loadEntries(page + 1)}>{t("admin.auditLoadMore")}</LoadingButton>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default InternalAuditLog;
