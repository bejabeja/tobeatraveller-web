import { useMemo } from "react";
import { draftToResume } from "@tobeatraveller/shared";
import { copiedTripPath, latestCopiedTrip } from "../utils/copiedTripStorage";
import { readItineraryDraft } from "../utils/itineraryDraftStorage";

// On the web a trip is only created in the form, with planning by AI one of its steps.
const DRAFT_PATH = "/create-itinerary";

// Sent with the link that offers to pick it up: whoever follows it already chose to continue,
// so the form does not ask again.
export const RESUME_DRAFT_STATE = { resumeDraft: true };

// The trip they left half done on this device, with where to pick it up: the one of their account
// or a route copied without one, whichever they changed last. Read when the page opens: coming
// back from the form mounts it again.
export const useUnfinishedDraft = (userId) => useMemo(() => {
  const copy = latestCopiedTrip();
  const own = userId ? draftToResume({ form: readItineraryDraft(userId) }) : null;
  if (copy && !(own?.savedAt > copy.draft.savedAt)) {
    return { ...draftToResume({ form: copy.draft }), path: copiedTripPath(copy.tripId) };
  }
  return own && { ...own, path: DRAFT_PATH, state: RESUME_DRAFT_STATE };
}, [userId]);
