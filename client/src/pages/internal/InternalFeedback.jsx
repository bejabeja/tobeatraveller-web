import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FEEDBACK_STATUSES, createLatestRequestTracker } from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import LoadingButton from "../../components/LoadingButton";
import { getFeedback, updateFeedbackStatus } from "../../services/feedback";
import "./InternalFeedback.scss";

const PAGE_SIZE = 20;
const SKELETON_ITEMS = 2;
const ALL_STATUSES = "";

const ACTION_LABEL_BY_STATUS = {
  [FEEDBACK_STATUSES.NEW]: "admin.feedbackReopen",
  [FEEDBACK_STATUSES.SEEN]: "admin.feedbackMarkSeen",
  [FEEDBACK_STATUSES.DONE]: "admin.feedbackMarkDone",
};

// The web sends a path, the app the name of a screen, and either can be anything the sender's
// request said. Only a path of this site is opened: "//other.site", a backslash or a tab (which
// the browser drops, turning "/\t/x" into "//x") would take the team to another site.
const SITE_PATH_PATTERN = /^\/(?![/\\])[^\s\\]*$/;
const isSitePath = (page) => typeof page === "string" && SITE_PATH_PATTERN.test(page);

// What people sent from "Help us improve", newest first. New ones are the default
// view; marking one seen or done takes it off that list.
const InternalFeedback = () => {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState(FEEDBACK_STATUSES.NEW);
  // Each list keeps the filter it was loaded for: a change saved after another filter was
  // chosen is applied to the list on screen then, not to the one it was made from.
  const [list, setList] = useState({ status: FEEDBACK_STATUSES.NEW, items: [], totalCount: 0 });
  const { items, totalCount } = list;
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [updating, setUpdating] = useState(null);
  // A filter chosen while an earlier list is still on its way: the earlier answer must not replace it.
  const [requests] = useState(createLatestRequestTracker);

  const load = useCallback(() => {
    const requestId = requests.start();
    setLoading(true);
    getFeedback({ status: status || undefined, limit: PAGE_SIZE })
      .then(({ feedback, totalCount: total }) => {
        if (!requests.isLatest(requestId)) return;
        setList({ status, items: feedback, totalCount: total });
        setError(false);
      })
      .catch(() => { if (requests.isLatest(requestId)) setError(true); })
      .finally(() => { if (requests.isLatest(requestId)) setLoading(false); });
  }, [status, requests]);

  useEffect(load, [load]);

  const loadMore = async () => {
    const requestId = requests.start();
    setLoadingMore(true);
    try {
      const { feedback, totalCount: total } = await getFeedback({ status: list.status || undefined, limit: PAGE_SIZE, offset: items.length });
      if (!requests.isLatest(requestId)) return;
      setList((current) => ({ ...current, items: [...current.items, ...feedback], totalCount: total }));
    } catch {
      if (requests.isLatest(requestId)) toast.error(t("admin.feedbackLoadError"));
    } finally {
      setLoadingMore(false);
    }
  };

  const changeStatus = async (item, nextStatus) => {
    setUpdating(item.id);
    try {
      const { feedback: updated } = await updateFeedbackStatus(item.id, nextStatus);
      setList((current) => {
        if (!current.items.some(({ id }) => id === item.id)) return current;
        if (current.status && current.status !== updated.status) {
          return { ...current, items: current.items.filter(({ id }) => id !== item.id), totalCount: current.totalCount - 1 };
        }
        return {
          ...current,
          items: current.items.map((existing) => (existing.id === item.id ? { ...existing, status: updated.status } : existing)),
        };
      });
    } catch (updateError) {
      toast.error(updateError.message || t("admin.feedbackUpdateError"));
    } finally {
      setUpdating(null);
    }
  };

  const filterButton = (value, label) => (
    <button
      key={value || "all"}
      type="button"
      className={`internal-feedback__filter${status === value ? " internal-feedback__filter--active" : ""}`}
      aria-pressed={status === value}
      onClick={() => setStatus(value)}
    >
      {label}
    </button>
  );

  return (
    <section className="internal-feedback">
      <div className="internal-feedback__filters">
        {Object.values(FEEDBACK_STATUSES).map((value) => filterButton(value, t(`admin.feedbackStatus.${value}`)))}
        {filterButton(ALL_STATUSES, t("admin.feedbackFilterAll"))}
      </div>

      {error ? (
        <FeatureLoadState status="error" onRetry={load} />
      ) : loading ? (
        <ul className="internal-feedback__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ITEMS }, (_, i) => (
            <li key={i} className="internal-feedback__item">
              <div className="skeleton skeleton--text internal-feedback__kind-skeleton" />
              <div className="skeleton internal-feedback__message-skeleton" />
              <div className="skeleton skeleton--text short" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <p className="internal-feedback__empty">{t("admin.feedbackEmpty")}</p>
      ) : (
        <ul className="internal-feedback__list">
          {items.map((item) => (
            <li key={item.id} className="internal-feedback__item">
              <div className="internal-feedback__head">
                <strong>{t(`feedback.kind.${item.kind}`)}</strong>
                <span className={`internal-feedback__status internal-feedback__status--${item.status}`}>
                  {t(`admin.feedbackStatus.${item.status}`)}
                </span>
                <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(i18n.language)}</time>
              </div>
              <p className="internal-feedback__message">{item.message}</p>
              <p className="internal-feedback__context">
                {t("admin.feedbackBy", { name: `@${item.username ?? "?"}` })}
                {" · "}
                {isSitePath(item.page) ? <Link to={item.page}>{item.page}</Link> : (item.page ?? t("admin.feedbackUnknownPage"))}
                {" · "}
                {t(`admin.signupDevices.${item.device}`)}
              </p>
              <div className="internal-feedback__buttons">
                {Object.values(FEEDBACK_STATUSES).filter((value) => value !== item.status).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="btn btn--secondary"
                    disabled={updating === item.id}
                    onClick={() => changeStatus(item, value)}
                  >
                    {t(ACTION_LABEL_BY_STATUS[value])}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      {!loading && !error && items.length < totalCount && (
        <div className="internal-feedback__more">
          <LoadingButton onClick={loadMore} isLoading={loadingMore}>{t("common.loadMore")}</LoadingButton>
        </div>
      )}
    </section>
  );
};

export default InternalFeedback;
