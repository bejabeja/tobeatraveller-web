import { useEffect } from "react";
import { IoChevronBackOutline, IoNotificationsOutline } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  initNotifications,
  loadMoreNotifications,
  readAllNotifications,
  selectNotifications,
  selectNotificationsError,
  selectNotificationsLoading,
  selectNotificationsLoadingMore,
  selectNotificationsPage,
  selectNotificationsTotalPages,
} from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState";
import LoadError from "../../components/loadError/LoadError";
import NotificationItem, { NotificationItemSkeleton } from "../../components/notifications/NotificationItem";
import { useGoBack } from "../../hooks/useGoBack";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState";
import { groupNotifications } from "./groupNotifications";
import "./Notifications.scss";

const SKELETON_ROWS = 5;

const Notifications = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("notifications.title") });
  const dispatch = useDispatch();
  const goBack = useGoBack("/");
  const notifications = useSelector(selectNotifications);
  const loading = useSelector(selectNotificationsLoading);
  const loadingMore = useSelector(selectNotificationsLoadingMore);
  const error = useSelector(selectNotificationsError);
  const page = useSelector(selectNotificationsPage);
  const totalPages = useSelector(selectNotificationsTotalPages);
  const hasUnread = !loading && !error && notifications.some(({ isRead }) => !isRead);

  useEffect(() => {
    dispatch(initNotifications());
  }, [dispatch]);

  const markAllRead = async () => {
    const isDone = await dispatch(readAllNotifications());
    if (!isDone) toast.error(t("notifications.markReadError"));
  };

  return (
    <div className="notifications section__container">
      <header className="notifications__header">
        <button type="button" className="notifications__back" onClick={goBack} aria-label={t("common.back")}>
          <IoChevronBackOutline aria-hidden="true" />
        </button>
        <h1 className="notifications__title">{t("notifications.title")}</h1>
        {hasUnread && (
          <button type="button" className="notifications__read" onClick={markAllRead}>{t("notifications.markRead")}</button>
        )}
      </header>

      {loading ? (
        <div className="notifications__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => <NotificationItemSkeleton key={index} />)}
        </div>
      ) : error ? (
        <LoadError message={t("notifications.errorMsg")} onRetry={() => dispatch(initNotifications())} />
      ) : notifications.length === 0 ? (
        <EmptyState Icon={IoNotificationsOutline} title={t("notifications.upToDate")} text={t("notifications.upToDateText")}>
          {/* Most come from other people: the way to them, instead of a page that only waits. */}
          <Link to={EXPLORE_PEOPLE_PATH} className="btn btn--secondary">{t("home.seePeople")}</Link>
        </EmptyState>
      ) : (
        <>
          {groupNotifications(notifications).map(({ key, items }) => (
            <section key={key} className="notifications__group" aria-labelledby={`notifications-${key}`}>
              <h2 id={`notifications-${key}`} className="notifications__group-title">{t(`notifications.${key}`)}</h2>
              <div className="notifications__list">
                {items.map((notification) => <NotificationItem key={notification.id} notification={notification} />)}
              </div>
            </section>
          ))}
          {page < totalPages && (
            <button
              type="button"
              className="btn btn--secondary notifications__load-more"
              onClick={() => dispatch(loadMoreNotifications(page + 1))}
              disabled={loadingMore}
            >
              {loadingMore ? t("common.loading") : t("common.loadMore")}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default Notifications;
