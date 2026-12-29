import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useIsOnline } from "../../hooks/useIsOnline";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, offlineEditingCacheKey } from "../../utils/offlineCache";
import Notice from "../notice/Notice";

// Says there is no connection, and whether what is noted meanwhile is kept, which depends on the
// plan. `showsKeptCopy`: the page could not load and shows what it kept from the last visit.
const OfflineNotice = ({ showsKeptCopy }) => {
  const { t } = useTranslation();
  const userId = useSelector(selectAuthUser)?.id;
  const isOnline = useIsOnline();
  if (isOnline && !showsKeptCopy) return null;

  const canEditOffline = cacheGet(offlineEditingCacheKey(userId)) === true;
  return <Notice kind="offline">{t(canEditOffline ? "offline.keepWriting" : "common.showingCachedData")}</Notice>;
};

export default OfflineNotice;
