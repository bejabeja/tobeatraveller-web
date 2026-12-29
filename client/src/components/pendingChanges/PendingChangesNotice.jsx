import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CHANGE_STATUS, UNCONFIRMED_ERROR_CODE } from "@tobeatraveller/shared";
import Modal from "../modal/Modal";
import { discardChange, retryAllFailedChanges } from "../../offline/outbox";
import { useIsOnline } from "../../hooks/useIsOnline";
import { useOutbox } from "../../offline/useOutbox";
import "./PendingChangesNotice.scss";

// What was saved without a connection: while it waits it only says so, and what the server
// turned down is listed with its reason, to send again or let go.
const PendingChangesNotice = () => {
  const { t } = useTranslation();
  const { changes, pendingCount, failedCount, syncing } = useOutbox();
  const isOnline = useIsOnline();
  const [discardingId, setDiscardingId] = useState(null);
  // Without a connection OfflineNotice already says that it waits.
  const showsWaiting = pendingCount > 0 && isOnline;
  if (!showsWaiting && failedCount === 0) return null;

  const failedChanges = changes.filter((change) => change.status === CHANGE_STATUS.FAILED);
  const waitingMessage = syncing
    ? t("offline.syncing", { count: pendingCount })
    : t("offline.pendingNotice", { count: pendingCount });

  return (
    <div className="pending-changes" role="status">
      {showsWaiting && <p className="pending-changes__waiting">{waitingMessage}</p>}
      {failedCount > 0 && (
        <>
          <ul className="pending-changes__failed">
            {failedChanges.map((change) => (
              <li key={change.id} className="pending-changes__item">
                <div className="pending-changes__item-text">
                  <strong>{change.label || t(`offline.collection.${change.collection}`)}</strong>
                  <span>
                    {change.errorCode === UNCONFIRMED_ERROR_CODE ? t("offline.actionUnconfirmed") : (change.error || t("offline.statusFailed"))}
                  </span>
                </div>
                <button type="button" className="btn btn--ghost" onClick={() => setDiscardingId(change.id)}>
                  {t("offline.discard")}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn--secondary" onClick={retryAllFailedChanges}>
            {t("offline.retryAll")}
          </button>
        </>
      )}
      <Modal
        isOpen={discardingId !== null}
        onClose={() => setDiscardingId(null)}
        onConfirm={() => {
          discardChange(discardingId);
          setDiscardingId(null);
        }}
        title={t("offline.discardConfirmTitle")}
        description={t("offline.discardConfirmDesc")}
        confirmText={t("offline.discard")}
        type="danger"
      />
    </div>
  );
};

export default PendingChangesNotice;
