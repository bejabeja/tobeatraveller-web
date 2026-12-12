import { COLLECTIONS, packingListProgress } from "@tobeatraveller/shared";
import { useSelector } from "react-redux";
import { useOutbox } from "../offline/useOutbox";
import { selectAuthUser } from "../store/auth/authSelectors";
import { cacheGet, packingListItemsCacheKey } from "../utils/offlineCache";

// How far along each list is. What was ticked without a connection is not in the counts the
// server gave yet: with changes waiting, a list's progress comes from the items last loaded
// for it with those changes on top.
export const usePackingListProgress = () => {
  const authUser = useSelector(selectAuthUser);
  const { changes } = useOutbox();
  const hasPendingPackingChanges = changes.some((change) => change.collection === COLLECTIONS.PACKING_CHECKLIST);

  return (list) => {
    if (!hasPendingPackingChanges) return list;
    const keptItems = cacheGet(packingListItemsCacheKey(authUser?.id, list.id));
    return keptItems ? { ...list, ...packingListProgress(keptItems, changes, list.id) } : list;
  };
};
