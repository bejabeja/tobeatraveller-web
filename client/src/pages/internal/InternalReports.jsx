import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoFlagOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import { createLatestRequestTracker, REPORT_DECISIONS, REPORT_STATUSES, REPORT_TARGET_TYPES, userFacingError } from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import FilterPill from "../../components/filters/FilterPill";
import LoadingButton from "../../components/LoadingButton";
import { decideReport, getReports, reinstateReport } from "../../services/contentReports";
import "../../components/form/InputForm.scss";
import { PANEL_DATE_TIME } from "./panelDateTime";

const PAGE_SIZE = 20;
const SKELETON_REPORTS = 2;

const targetPath = ({ targetType, targetId }) => {
  if (targetType === REPORT_TARGET_TYPES.ITINERARY) return `/itinerary/${targetId}`;
  if (targetType === REPORT_TARGET_TYPES.USER) return `/profile/${targetId}`;
  return null;
};

// The queue of what people reported, oldest first. A decision is one click on
// a report that is still open; the note is for the record.
const InternalReports = () => {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState(REPORT_STATUSES.OPEN);
  const [reports, setReports] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [notes, setNotes] = useState({});
  const [deciding, setDeciding] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);
  // A filter chosen while an earlier list is still on its way: the earlier answer must not replace it.
  const [requests] = useState(createLatestRequestTracker);

  const load = useCallback(() => {
    const requestId = requests.start();
    setLoading(true);
    getReports({ status: status || undefined, limit: PAGE_SIZE })
      .then(({ reports: page, totalCount: total }) => {
        if (!requests.isLatest(requestId)) return;
        setReports(page);
        setTotalCount(total);
        setError(false);
      })
      .catch(() => { if (requests.isLatest(requestId)) setError(true); })
      .finally(() => { if (requests.isLatest(requestId)) setLoading(false); });
  }, [status, requests]);

  useEffect(load, [load, reloadCount]);
  // After a decision, the list of the filter on screen by then, not of the one it was made from.
  const reload = () => setReloadCount((count) => count + 1);

  const loadMore = async () => {
    const requestId = requests.start();
    setLoadingMore(true);
    try {
      const { reports: page, totalCount: total } = await getReports({ status: status || undefined, limit: PAGE_SIZE, offset: reports.length });
      if (!requests.isLatest(requestId)) return;
      setReports((current) => [...current, ...page]);
      setTotalCount(total);
    } catch {
      if (requests.isLatest(requestId)) toast.error(t("admin.reportsLoadError"));
    } finally {
      setLoadingMore(false);
    }
  };

  const decide = async (report, decision) => {
    setDeciding(report.id);
    try {
      await decideReport(report.id, { decision, note: notes[report.id] });
      toast.success(t("admin.reportDecided"));
      reload();
    } catch (decisionError) {
      toast.error(userFacingError(t, decisionError, t("admin.reportDecideError")));
    } finally {
      setDeciding(null);
    }
  };

  const reinstate = async (report) => {
    setDeciding(report.id);
    try {
      await reinstateReport(report.id, { note: notes[report.id] });
      toast.success(t("admin.reportReinstated"));
      reload();
    } catch (reinstateError) {
      toast.error(userFacingError(t, reinstateError, t("admin.reportDecideError")));
    } finally {
      setDeciding(null);
    }
  };

  return (
    <section className="internal-panel">
      <div className="internal-panel__filters">
        <FilterPill isOn={status === REPORT_STATUSES.OPEN} onClick={() => setStatus(REPORT_STATUSES.OPEN)}>{t("admin.reportsFilterOpen")}</FilterPill>
        <FilterPill isOn={!status} onClick={() => setStatus("")}>{t("admin.reportsFilterAll")}</FilterPill>
      </div>

      {error ? (
        <FeatureLoadState status="error" onRetry={load} />
      ) : loading ? (
        <ul className="internal-panel__items" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_REPORTS }, (_, i) => (
            <li key={i} className="internal-panel__item">
              <div className="internal-panel__head">
                <span className="skeleton skeleton--text internal-panel__skeleton internal-panel__skeleton--name" />
              </div>
              <div className="skeleton skeleton--text tagline-short" />
              <div className="skeleton internal-panel__skeleton internal-panel__skeleton--message" />
              <div className="skeleton skeleton--text short" />
            </li>
          ))}
        </ul>
      ) : reports.length === 0 ? (
        <EmptyState Icon={IoFlagOutline} text={t("admin.reportsEmpty")} />
      ) : (
        <ul className="internal-panel__items">
          {reports.map((report) => {
            const isOpen = report.status === REPORT_STATUSES.OPEN;
            const canReinstate = report.status === REPORT_STATUSES.REMOVED && report.targetType !== REPORT_TARGET_TYPES.USER;
            const path = targetPath(report);
            return (
              <li key={report.id} className="internal-panel__item">
                <div className="internal-panel__head">
                  <h2 className="internal-panel__name">{t(`report.reason.${report.reason}`)}</h2>
                  <span className={`internal-panel__tag${isOpen ? " internal-panel__tag--pending" : ""}`}>
                    {t(`admin.reportStatus.${report.status}`)}
                  </span>
                  <time className="internal-panel__meta internal-panel__date" dateTime={report.createdAt}>{new Date(report.createdAt).toLocaleString(i18n.language, PANEL_DATE_TIME)}</time>
                </div>
                <p className="internal-panel__meta">
                  {t("admin.reportAbout", { type: t(`report.targetType.${report.targetType}`), owner: `@${report.targetOwnerUsername ?? "?"}` })}
                  {path && <> · <Link to={path}>{t("admin.reportOpenTarget")}</Link></>}
                </p>
                {report.targetExcerpt && <blockquote className="internal-panel__text">{report.targetExcerpt}</blockquote>}
                {report.details && <p className="internal-panel__meta">{report.details}</p>}
                <p className="internal-panel__meta">{t("admin.reportBy", { name: `@${report.reporterUsername ?? "?"}` })}</p>
                {report.resolutionNote && <p className="internal-panel__meta">{report.resolutionNote}</p>}
                {report.reinstatementNote && <p className="internal-panel__meta">{report.reinstatementNote}</p>}

                {(isOpen || canReinstate) && (
                  <>
                    <label className="input">
                      <span className="input__label">{t("admin.reportNoteLabel")}</span>
                      <input
                        type="text"
                        className="input__field"
                        value={notes[report.id] ?? ""}
                        onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                      />
                    </label>
                    <div className="internal-panel__buttons">
                      {canReinstate && (
                        <button type="button" className="btn btn--secondary btn--sm" disabled={deciding === report.id} onClick={() => reinstate(report)}>
                          {t("admin.reportReinstate")}
                        </button>
                      )}
                      {isOpen && report.targetType !== REPORT_TARGET_TYPES.USER && (
                        <button type="button" className="btn btn--danger btn--sm" disabled={deciding === report.id} onClick={() => decide(report, REPORT_DECISIONS.REMOVE)}>
                          {t("admin.reportRemove")}
                        </button>
                      )}
                      {isOpen && (
                        <button type="button" className="btn btn--secondary btn--sm" disabled={deciding === report.id} onClick={() => decide(report, REPORT_DECISIONS.DISMISS)}>
                          {t("admin.reportDismiss")}
                        </button>
                      )}
                      {isOpen && report.targetType === REPORT_TARGET_TYPES.USER && (
                        <button type="button" className="btn btn--secondary btn--sm" disabled={deciding === report.id} onClick={() => decide(report, REPORT_DECISIONS.RESOLVE)}>
                          {t("admin.reportResolve")}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !error && reports.length < totalCount && (
        <div className="internal-panel__more">
          <LoadingButton onClick={loadMore} isLoading={loadingMore}>{t("common.loadMore")}</LoadingButton>
        </div>
      )}
    </section>
  );
};

export default InternalReports;
