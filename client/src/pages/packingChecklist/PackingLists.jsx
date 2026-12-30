import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { IoAddOutline } from "react-icons/io5";
import { LuListChecks } from "react-icons/lu";
import { useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  isNetworkError, isPackingListCapReachedError, localCalendarDay, PACKING_TEMPLATES, packingTemplateItems, packingTemplateOptions, suggestedTemplateForTrip,
  toAppLanguage, tripsToLinkTo, userFacingError,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import EmptyState from "../../components/emptyState/EmptyState";
import ToolHeader from "../../components/toolPage/ToolHeader";
import { createPackingList, getPackingLists } from "../../services/packingChecklist";
import { selectMyItineraries, selectMyItinerariesLoaded } from "../../store/user/userInfoSelectors";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { usePackingListProgress } from "../../hooks/usePackingListProgress";
import { useRefetchAfterSync } from "../../offline/useOutbox";
import { cacheGet, cacheSet, packingListsCacheKey } from "../../utils/offlineCache";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import PackingListFormModal from "./PackingListFormModal";
import PackingProgress from "./PackingProgress";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import "../../components/filters/FilterPill.scss";
import "./PackingLists.scss";

const SKELETON_ROWS = 3;
const READY_TEMPLATES = packingTemplateOptions.filter(({ id }) => id !== PACKING_TEMPLATES.EMPTY);
// ?forTrip=<id> opens the new list already for that trip (from the home
// card or the trip's page).
const FOR_TRIP_PARAM = "forTrip";

// Every list someone keeps (before driving off, a weekend, winter...), each
// with how far along it is.
const PackingLists = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.packingChecklist") });
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());
  const tripsLoaded = useSelector(selectMyItinerariesLoaded);
  const forTripId = searchParams.get(FOR_TRIP_PARAM) ?? "";
  const forTrip = trips.find(trip => trip.id === forTripId);

  const [lists, setLists] = useState([]);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const [showingCached, setShowingCached] = useState(false);
  const cacheKey = packingListsCacheKey(useSelector(selectAuthUser)?.id);
  const progressOf = usePackingListProgress();

  const loadLists = () => {
    setLoading(true);
    getPackingLists()
      .then((result) => {
        setLists(result.lists);
        setUsage(result.freeTierUsage);
        setError(null);
        setShowingCached(false);
        cacheSet(cacheKey, result);
      })
      .catch((err) => {
        const cached = isNetworkError(err) ? cacheGet(cacheKey) : null;
        if (!cached) {
          setError("error");
          return;
        }
        setLists(cached.lists ?? []);
        setUsage(cached.freeTierUsage);
        setError(null);
        setShowingCached(true);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadLists(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once on opening the page
  useRefetchAfterSync(loadLists);

  const atFreeLimit = !!usage?.limited && usage.used >= usage.limit;

  const openForm = () => {
    setCapReached(atFreeLimit);
    setFormOpen(true);
  };

  // Once the lists are in, so a free plan with no room left offers Premium
  // straight away, and the trips, so the form starts out for that trip.
  useEffect(() => {
    if (forTripId && !loading && tripsLoaded) openForm();
  }, [forTripId, loading, tripsLoaded]); // eslint-disable-line react-hooks/exhaustive-deps -- opened once, when what it needs is in

  const closeForm = () => {
    setFormOpen(false);
    if (forTripId) setSearchParams({}, { replace: true });
  };

  const createList = async ({ name, template, itineraryId }) => {
    try {
      const list = await createPackingList({ name, items: packingTemplateItems(template, toAppLanguage(i18n.language)), itineraryId });
      trackEvent(ANALYTICS_EVENTS.PACKING_LIST_CREATED, { template, for_trip: Boolean(itineraryId) });
      navigate(`/packing-checklist/${list.id}`);
    } catch (err) {
      if (isPackingListCapReachedError(err)) {
        setCapReached(true);
        setFormOpen(true);
        return;
      }
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const templateName = (template) => p(`templates.${template}.name`);

  // One tap: the list is made with the template's things and name, and opens to take out what is not needed.
  const createFromTemplate = async (template) => {
    setCreating(true);
    await createList({ name: templateName(template), template, itineraryId: null });
    setCreating(false);
  };

  if (error) {
    return (
      <section className="tool-page section__container">
        <FeatureLoadState status={error} feature="packingChecklist" title={p("title")} onRetry={loadLists} />
      </section>
    );
  }

  const isEmpty = !loading && lists.length === 0;

  return (
    <section className="packing-lists tool-page section__container">
      <OfflineNotice showsKeptCopy={showingCached} />
      <ToolHeader
        title={p("title")}
        usage={usage}
        usageLabel={usage && p("freeTierUsage", { used: usage.used, limit: usage.limit })}
        actionLabel={p("newListShort")}
        actionName={p("newList")}
        ActionIcon={IoAddOutline}
        onAction={isEmpty ? undefined : openForm}
      />
      <PendingChangesNotice />

      {loading ? (
        <div className="packing-lists__rows" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <div key={i} className="packing-lists__row">
              <span className="skeleton skeleton--text packing-lists__name-skeleton" />
              <PackingProgress checked={0} total={0} />
            </div>
          ))}
        </div>
      ) : isEmpty ? (
        <EmptyState Icon={LuListChecks} title={p("emptyTitle")} text={p("emptyText")}>
          <button type="button" className="btn btn--primary" onClick={() => createFromTemplate(PACKING_TEMPLATES.DEPARTURE)} disabled={creating}>
            {p("useTemplate", { name: templateName(PACKING_TEMPLATES.DEPARTURE) })}
          </button>
          <button type="button" className="btn btn--secondary" onClick={openForm}>{p("blankList")}</button>
        </EmptyState>
      ) : (
        <div className="tool-columns">
          <div className="tool-columns__main">
            <ul className="packing-lists__rows">
              {lists.map(progressOf).map((list) => (
                <li key={list.id}>
                  <Link to={`/packing-checklist/${list.id}`} className="packing-lists__row">
                    <span className="packing-lists__row-top">
                      <span className="packing-lists__row-name">{list.name}</span>
                      <span className={`packing-lists__row-count${list.checkedCount > 0 ? " packing-lists__row-count--started" : ""}`}>
                        {list.itemCount === 0
                          ? p("listEmpty")
                          : p("count", { checked: list.checkedCount, total: list.itemCount })}
                      </span>
                    </span>
                    {list.itinerary && <span className="packing-lists__row-trip">{p("forTrip", { title: list.itinerary.title })}</span>}
                    <PackingProgress checked={list.checkedCount} total={list.itemCount} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* With the free lists used up there is no room for another: the top offers Premium. */}
          {!atFreeLimit && (
            <div className="tool-columns__side">
              <section className="packing-lists__templates" aria-labelledby="packing-templates-title">
                <h2 id="packing-templates-title" className="packing-lists__templates-title">{p("startFromTemplate")}</h2>
                <div className="packing-lists__templates-options">
                  {READY_TEMPLATES.map(({ id }) => (
                    <button key={id} type="button" className="filter-chip" onClick={() => createFromTemplate(id)} disabled={creating}>
                      <IoAddOutline aria-hidden="true" /> {templateName(id)}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <PackingListFormModal
          title={p("newList")}
          submitLabel={p("createList")}
          withTemplates
          trips={trips}
          initialTripId={forTrip ? forTrip.id : ""}
          initialTemplate={forTrip ? suggestedTemplateForTrip(forTrip) : PACKING_TEMPLATES.EMPTY}
          capReached={capReached}
          onClose={closeForm}
          onSubmit={createList}
        />
      )}
    </section>
  );
};

export default PackingLists;
