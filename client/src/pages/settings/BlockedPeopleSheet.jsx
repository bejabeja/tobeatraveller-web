import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { IoBanOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import EmptyState from "../../components/emptyState/EmptyState";
import LoadError from "../../components/loadError/LoadError";
import Sheet from "../../components/sheet/Sheet";
import { getBlockedUsers, unblockUser } from "../../services/blocks";
import { generateAvatar } from "../../utils/constants/constants";

const BlockedPeopleSheet = ({ onClose }) => {
  const { t } = useTranslation();
  const [blockedUsers, setBlockedUsers] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [unblockingId, setUnblockingId] = useState(null);

  const load = useCallback(() => {
    setLoadFailed(false);
    getBlockedUsers().then(setBlockedUsers).catch(() => setLoadFailed(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleUnblock = async (user) => {
    setUnblockingId(user.id);
    try {
      await unblockUser(user.id);
      setBlockedUsers((previous) => previous.filter((blocked) => blocked.id !== user.id));
      toast.success(t("block.unblocked", { username: user.username }));
    } catch {
      toast.error(t("block.error"));
    } finally {
      setUnblockingId(null);
    }
  };

  return (
    <Sheet title={t("settings.blockedPeople")} onClose={onClose}>
      {loadFailed && <LoadError message={t("block.listError")} onRetry={load} />}
      {!loadFailed && blockedUsers === null && <div className="skeleton settings__blocked-skeleton" aria-hidden="true" />}
      {blockedUsers?.length === 0 && <EmptyState Icon={IoBanOutline} text={t("settings.blockedPeopleEmpty")} />}
      {blockedUsers?.length > 0 && (
        <div className="settings__rows">
          {blockedUsers.map((user) => (
            <div key={user.id} className="settings__row">
              <Link to={`/profile/${user.id}`} className="settings__blocked-user">
                <img
                  className="settings__blocked-avatar"
                  src={user.avatarUrl || generateAvatar(user.username)}
                  alt=""
                  onError={(event) => { event.currentTarget.src = generateAvatar(user.username); }}
                />
                <span className="settings__row-label">@{user.username}</span>
              </Link>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => handleUnblock(user)} disabled={unblockingId === user.id}>
                {t("block.unblockButton")}
              </button>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
};

export default BlockedPeopleSheet;
