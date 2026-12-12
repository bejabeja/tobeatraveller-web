import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { findNextTrip, listsForTrip, localCalendarDay } from "@tobeatraveller/shared";
import { getPackingLists } from "../../services/packingChecklist";
import { usePackingListProgress } from "../../hooks/usePackingListProgress";
import { loadKeepingCopy } from "../../offline/keptCopy";
import { useRefetchAfterSync } from "../../offline/useOutbox";
import { packingListsCacheKey } from "../../utils/offlineCache";
import { useUnfinishedDraft } from "../../hooks/useUnfinishedDraft";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMyItineraries, selectMyItinerariesError, selectMyItinerariesLoaded } from "../../store/user/userInfoSelectors";

const NextTrip = () => {
  const { t } = useTranslation();
  const itineraries = useSelector(selectMyItineraries);
  const loaded = useSelector(selectMyItinerariesLoaded);
  const failed = Boolean(useSelector(selectMyItinerariesError));
  const userId = useSelector(selectAuthUser)?.id;
  const draft = useUnfinishedDraft(userId);
  const progressOf = usePackingListProgress();
  const next = loaded ? findNextTrip(itineraries, localCalendarDay()) : null;
  const nextTripId = next?.itinerary.id;
  // Undefined until its lists are known: offering to start one before (or
  // when they can't be loaded) could make a second list for the same trip.
  const [keptTripList, setTripList] = useState(undefined);
  // What was ticked without a connection counts in its progress too.
  const tripList = keptTripList ? progressOf(keptTripList) : keptTripList;

  // Its packing list, to show how far along it is (or offer to start one).
  const loadTripList = useCallback(() => {
    if (!nextTripId) return;
    loadKeepingCopy(packingListsCacheKey(userId), getPackingLists)
      .then(({ lists }) => setTripList(listsForTrip(lists, nextTripId)[0] ?? null))
      .catch(() => {});
  }, [nextTripId, userId]);

  useEffect(() => {
    setTripList(undefined);
    loadTripList();
  }, [loadTripList]);
  useRefetchAfterSync(loadTripList);

  // Failing never marks them loaded: nothing then, as before, instead of a room that pulses for good.
  if (!loaded && failed) return null;

  // As much room as the usual answer (a line and the button) while the trips arrive, so the
  // cover does not grow under the greeting.
  if (!loaded) {
    return (
      <div className="hero__next-trip" aria-hidden="true">
        <span className="hero__next-trip-skeleton hero__next-trip-skeleton--line" />
        <span className="hero__next-trip-skeleton hero__next-trip-skeleton--button" />
      </div>
    );
  }

  const planTrip = (
    <Link to="/create-itinerary" className={next ? "hero__plan-link" : "btn btn--primary"}>
      {t("home.planTrip")}
    </Link>
  );

  // What they left half done comes first when they have no trip coming: it is the next
  // thing they were doing. With one coming it is a link under it, not a second card.
  if (!next) {
    return draft ? (
      <div className="hero__next-trip">
        <Link to={draft.path} state={draft.state} className="hero__next-trip-card">
          <span className="hero__next-trip-label">{t("home.draftLabel")}</span>
          <span className="hero__next-trip-title">{draft.name || t("home.draftUnnamed")}</span>
          <span className="hero__next-trip-when">{t("home.draftContinue")} →</span>
        </Link>
        <div className="hero__next-trip-links">{planTrip}</div>
      </div>
    ) : (
      <div className="hero__next-trip hero__next-trip--none">
        <p className="hero__next-trip-title">{t("home.noNextTrip")}</p>
        {planTrip}
      </div>
    );
  }

  const { itinerary } = next;
  const when = next.isOngoing
    ? t("home.onTripDay", { day: next.dayOfTrip, total: next.totalDays })
    : t("home.nextTripIn", { count: next.daysUntil });
  return (
    <div className="hero__next-trip">
      <Link to={`/itinerary/${itinerary.id}`} className="hero__next-trip-card">
        <span className="hero__next-trip-label">{next.isOngoing ? t("home.onTripLabel") : t("home.nextTripLabel")}</span>
        <span className="hero__next-trip-title">{itinerary.title}</span>
        <span className="hero__next-trip-when">
          {[when, itinerary.location?.name].filter(Boolean).join(" · ")}
        </span>
      </Link>
      <div className="hero__next-trip-links">
        {tripList === undefined ? null : tripList ? (
          <Link to={`/packing-checklist/${tripList.id}`} className="hero__plan-link">
            🎒 {t("home.tripListProgress", { name: tripList.name, checked: tripList.checkedCount, total: tripList.itemCount })}
          </Link>
        ) : (
          <Link to={`/packing-checklist?forTrip=${itinerary.id}`} className="hero__plan-link">
            🎒 {t("home.prepareTrip")}
          </Link>
        )}
        {draft && (
          <Link to={draft.path} state={draft.state} className="hero__plan-link">
            ✏️ {t("home.draftLabel")}: {draft.name || t("home.draftUnnamed")}
          </Link>
        )}
        {planTrip}
      </div>
    </div>
  );
};

export default NextTrip;
