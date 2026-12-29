import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { isNetworkError } from "@tobeatraveller/shared";
import { loadKeepingCopy } from "../offline/keptCopy";
import { getLifeDiaryEntries } from "../services/lifeDiary";
import { getPackingLists } from "../services/packingChecklist";
import { selectAuthUser } from "../store/auth/authSelectors";
import { cacheGet, lifeDiaryCacheKey, packingListsCacheKey } from "../utils/offlineCache";
import { usePackingListProgress } from "./usePackingListProgress";

// The lists of the trip and the last entry of the diary, for the page of the tools. Undefined
// while they arrive and null when they can't be known, each on its own.
export const useToolsSummary = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const progressOf = usePackingListProgress();
  const [lists, setLists] = useState(undefined);
  const [diaryEntries, setDiaryEntries] = useState(undefined);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    const keep = (setLoaded) => (loaded) => { if (!cancelled) setLoaded(loaded); };
    loadKeepingCopy(packingListsCacheKey(userId), getPackingLists)
      .then((result) => result.lists, () => null)
      .then(keep(setLists));
    // Only the last entry is asked for, so it is not kept over the pages the diary kept.
    getLifeDiaryEntries({ limit: 1 })
      .then((page) => page.entries, (err) => (isNetworkError(err) ? cacheGet(lifeDiaryCacheKey(userId)) : null))
      .then(keep(setDiaryEntries));
    return () => { cancelled = true; };
  }, [userId]);

  return { lists: lists?.map(progressOf) ?? lists, diaryEntries };
};
