import { useEffect, useRef, useSyncExternalStore } from "react";
import { CHANGE_STATUS } from "@tobeatraveller/shared";
import { cacheGet, cacheSet, offlineEditingCacheKey } from "../utils/offlineCache";
import {
  getOutboxState, loadOutbox, setOfflineEditingEnabled, setOutboxOnline, subscribeOutbox, syncOutbox,
} from "./outbox";

export const useOutbox = () => {
  const { changes, syncing, syncVersion } = useSyncExternalStore(subscribeOutbox, getOutboxState);
  const failedCount = changes.filter((change) => change.status === CHANGE_STATUS.FAILED).length;
  return { changes, syncing, syncVersion, failedCount, pendingCount: changes.length - failedCount };
};

// Asks the page for its data again after each sync that sent something, but not on mount:
// the page already loads then.
export const useRefetchAfterSync = (refetch) => {
  const { syncVersion } = useSyncExternalStore(subscribeOutbox, getOutboxState);
  const handledSyncVersionRef = useRef(syncVersion);
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  useEffect(() => {
    if (syncVersion === handledSyncVersionRef.current) return;
    handledSyncVersionRef.current = syncVersion;
    refetchRef.current();
  }, [syncVersion]);
};

// Loads the signed-in user's queue and sends it on load, when the connection comes back
// and when the tab is shown again. `offlineEditingEnabled` is null while it cannot be known
// (the page opened without a connection): the answer of the last visit stands until then.
export const useOutboxSync = (userId, offlineEditingEnabled) => {
  useEffect(() => {
    if (!userId) return;
    if (offlineEditingEnabled === null) {
      setOfflineEditingEnabled(cacheGet(offlineEditingCacheKey(userId)) === true);
      return;
    }
    setOfflineEditingEnabled(offlineEditingEnabled);
    cacheSet(offlineEditingCacheKey(userId), offlineEditingEnabled);
  }, [userId, offlineEditingEnabled]);

  useEffect(() => {
    if (!userId) return;
    loadOutbox(userId).then(syncOutbox);
  }, [userId]);

  useEffect(() => {
    const updateOnline = () => setOutboxOnline(navigator.onLine);
    const syncWhenShown = () => {
      if (document.visibilityState === "visible") syncOutbox();
    };
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    document.addEventListener("visibilitychange", syncWhenShown);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      document.removeEventListener("visibilitychange", syncWhenShown);
    };
  }, []);
};
