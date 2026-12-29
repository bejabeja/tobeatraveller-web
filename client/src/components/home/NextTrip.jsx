import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { findNextTrip, listsForTrip, localCalendarDay, placeName } from "@tobeatraveller/shared";
import { getPackingLists } from "../../services/packingChecklist";
import { usePackingListProgress } from "../../hooks/usePackingListProgress";
import { loadKeepingCopy } from "../../offline/keptCopy";
import { useRefetchAfterSync } from "../../offline/useOutbox";
import { packingListsCacheKey } from "../../utils/offlineCache";
import { useUnfinishedDraft } from "../../hooks/useUnfinishedDraft";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { selectMyItineraries, selectMyItinerariesError, selectMyItinerariesLoaded } from "../../store/user/userInfoSelectors";
import "./NextTrip.scss";

const TripPanel = ({ label, title, text, to, state, action, children }) => (
  <section className="next-trip">
    <p className="next-trip__label">{label}</p>
    <h2 className="next-trip__title">{title}</h2>
    {text && <p className="next-trip__text">{text}</p>}
    <div className="next-trip__actions">
      <Link to={to} state={state} className="btn next-trip__button">{action}</Link>
      {children}
    </div>
  </section>
);

// The trip coming, else the one left half done, else the way to plan one. While they are starting
// out the first steps already ask for that last one.
const NextTrip = ({ isStarting = false }) => {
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

  // Failing never marks them loaded: nothing then, instead of a room that pulses for good.
  if (!loaded && failed) return null;
  if (!loaded) return <div className="skeleton next-trip__skeleton" aria-hidden="true" />;

  const draftName = draft && (draft.name || t("home.draftUnnamed"));

  if (!next) {
    if (draft) {
      return <TripPanel label={t("home.draftLabel")} title={draftName} to={draft.path} state={draft.state} action={t("home.draftContinue")} />;
    }
    if (isStarting) return null;
    return <TripPanel label={t("home.nextTripLabel")} title={t("home.noNextTrip")} to="/create-itinerary" action={t("itinerary.planWithAIGo")} />;
  }

  const { itinerary } = next;
  const when = next.isOngoing
    ? t("home.onTripDay", { day: next.dayOfTrip, total: next.totalDays })
    : t("home.nextTripIn", { count: next.daysUntil });
  return (
    <TripPanel
      label={`${next.isOngoing ? t("home.onTripLabel") : t("home.nextTripLabel")} · ${when}`}
      title={itinerary.title}
      text={placeName(itinerary.location)}
      to={`/itinerary/${itinerary.id}`}
      action={t("home.openRoute")}
    >
      {tripList === undefined ? null : tripList ? (
        <Link to={`/packing-checklist/${tripList.id}`} className="next-trip__link">
          {t("home.tripListProgress", { name: tripList.name, checked: tripList.checkedCount, total: tripList.itemCount })}
        </Link>
      ) : (
        <Link to={`/packing-checklist?forTrip=${itinerary.id}`} className="next-trip__link">{t("home.prepareTrip")}</Link>
      )}
      {draft && <Link to={draft.path} state={draft.state} className="next-trip__link">{t("home.draftLabel")}: {draftName}</Link>}
    </TripPanel>
  );
};

export default NextTrip;
