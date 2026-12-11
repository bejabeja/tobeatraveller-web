import { useCallback, useRef, useState } from "react";
import { clearItineraryDraftPhotos, readItineraryDraftPhotos, saveItineraryDraftPhotos } from "../utils/itineraryDraftPhotos";
import { clearItineraryDraft, readItineraryDraft, saveItineraryDraft } from "../utils/itineraryDraftStorage";

const lookFor = (userId) => ({ userId, draft: userId ? readItineraryDraft(userId) : null });

// `pendingDraft` is what was left unfinished on this device, read when the form
// opens: the form waits for the person to continue it or start over before it
// begins saving, so what they had is never overwritten by an empty form. The
// account can arrive a moment after the first render, so the draft is looked
// for again whenever it changes, before anything is saved. Its photos are kept
// apart (they are files) and always go with it.
export const useItineraryDraft = (userId) => {
  const [found, setFound] = useState(() => lookFor(userId));
  if (found.userId !== userId) setFound(lookFor(userId));
  const pendingDraft = found.userId === userId ? found.draft : null;

  // Once the trip is published the form can stay on screen for a moment (the next page is
  // still loading) and keep autosaving, which would bring the trip back as "unfinished".
  const finished = useRef(false);

  const save = useCallback((draft) => {
    if (userId && !finished.current) saveItineraryDraft(userId, draft);
  }, [userId]);

  const savePhotos = useCallback((photos) => {
    if (userId && !finished.current) saveItineraryDraftPhotos(userId, photos);
  }, [userId]);

  const readPhotos = useCallback(
    () => (userId ? readItineraryDraftPhotos(userId) : Promise.resolve(null)),
    [userId]
  );

  const clear = useCallback(() => {
    if (!userId) return;
    clearItineraryDraft(userId);
    clearItineraryDraftPhotos(userId);
  }, [userId]);

  const finish = useCallback(() => {
    finished.current = true;
    if (!userId) return;
    clearItineraryDraft(userId);
    clearItineraryDraftPhotos(userId);
  }, [userId]);

  const resolvePending = useCallback(() => setFound((current) => ({ ...current, draft: null })), []);

  return { pendingDraft, resolvePending, save, savePhotos, readPhotos, clear, finish };
};
