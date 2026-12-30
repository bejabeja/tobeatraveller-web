import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { DEFAULT_TRIP_CURRENCY, isNotFoundError, keptExperienceDescription, ownCoverPhotoUrl, pickableTripCategory, splitStepNote, SUPPORTED_APP_LANGUAGES, tripSaveError, placeName } from "@tobeatraveller/shared";
import AiGenerationUpsell from "../../components/aiGenerationUpsell/AiGenerationUpsell";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getItineraryById, updateItinerary } from "../../services/itinerary";
import { setUserInfo, setUserInfoItineraries } from "../../store/user/userInfoActions";
import { selectMe } from "../../store/user/userInfoSelectors";
import { EXISTING_ITINERARY_VISIBILITY_FALLBACK } from "../../utils/schemasValidation";
import ExperienceForm from "./ExperienceForm";
import Error from "../error/Error";
import NotFound from "../error/NotFound";
import FormSkeleton from "../../components/pageSkeleton/FormSkeleton";
import { DEFAULT_EXPERIENCE_DAYS, MIN_TRAVELERS, useExperienceForm } from "./useExperienceForm";

const byDayThenOrder = (a, b) => (a.dayNumber ?? 1) - (b.dayNumber ?? 1) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0);

const toStep = (place) => {
  const { description, personalNote } = splitStepNote(place.description);
  return {
    _key: `loaded-${place.id}`,
    _id: place.id,
    name: place.name ?? "",
    description,
    personalNote,
    category: place.category ?? "other",
    dayNumber: place.dayNumber ?? 1,
    lat: Number(place.latitude) || 0,
    lon: Number(place.longitude) || 0,
    mood: null,
  };
};

const EditExperience = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("itinerary.editItinerary") });
  const { id }     = useParams();
  const dispatch   = useDispatch();
  const navigate   = useNavigate();
  const userMe     = useSelector(selectMe);
  const ce = (key, vars) => t(`createExperience.${key}`, vars);

  const [loading, setLoading]   = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving]     = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [ownerId, setOwnerId]   = useState(null);
  const [aiPremiumRequired, setAiPremiumRequired] = useState(false);

  const form = useExperienceForm({
    initialPhase: "review",
    initialIsPublic: EXISTING_ITINERARY_VISIBILITY_FALLBACK,
    onGenerateStart: () => setAiPremiumRequired(false),
    onPremiumRequired: () => setAiPremiumRequired(true),
  });
  const isMyItinerary = !!userMe && !!ownerId && userMe.id === ownerId;

  useEffect(() => {
    setLoadError(null);
    // The automatic description may be in a language the web has not loaded: telling it apart needs them all.
    Promise.all([getItineraryById(id), i18n.loadLanguages(SUPPORTED_APP_LANGUAGES).catch(() => {})]).then(([data]) => {
      setOwnerId(data.userId ?? null);
      setPhotoUrl(ownCoverPhotoUrl(data) ?? "");
      form.setTitle(data.title ?? "");
      form.setDays(data.tripTotalDays ?? DEFAULT_EXPERIENCE_DAYS);
      form.setStartDate(data.startDate ?? null);
      form.setCategory(pickableTripCategory(data.category));
      form.setTravelers(data.numberOfPeople ?? MIN_TRAVELERS);
      form.setBudget(Number(data.budget) > 0 ? Number(data.budget) : null);
      form.setCurrency(data.currency || DEFAULT_TRIP_CURRENCY);
      form.setKeptDescription(keptExperienceDescription(data.description, { days: data.tripTotalDays, location: data.location }, t));
      form.setIsPublic(data.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK);
      form.setVehicleType(data.vehicleType ?? null);

      const destination = {
        name: data.location?.name ?? "",
        label: data.location?.label ?? data.location?.name ?? "",
        coordinates: { lat: data.location?.lat ?? 0, lon: data.location?.lon ?? 0 },
      };
      form.setDestination(destination);
      form.setDestQuery(placeName(destination));
      form.setSteps([...(data.places ?? [])].sort(byDayThenOrder).map(toStep));
      setLoading(false);
    }).catch(setLoadError);
  }, [id, loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!form.title.trim()) { toast.error(ce("addTitleError")); return; }
    setSaving(true);
    try {
      const body = { ...form.buildItineraryBody(), ...(form.coverRemoved && photoUrl && { removePhoto: true }) };
      await updateItinerary(id, form.toFormData(body));
      toast.success(ce("savedSuccess"));
      dispatch(setUserInfo(userMe.id));
      dispatch(setUserInfoItineraries());
      navigate(`/itinerary/${id}`);
    } catch (error) {
      toast.error(tripSaveError(t, error, ce("saveError")));
    } finally {
      setSaving(false);
    }
  };

  // Asking again cannot bring back a trip that does not exist or is private.
  if (isNotFoundError(loadError)) return <NotFound message={t("errors.itineraryNotFoundOrPrivate")} />;
  if (loadError) return <Error message={t("errors.itineraryLoad")} onRetry={() => setLoadAttempt((count) => count + 1)} />;

  if (loading) {
    return (
      <div className="cexp section__container">
        <FormSkeleton />
      </div>
    );
  }

  return (
    <ExperienceForm
      form={form}
      imageUrl={photoUrl}
      canSave={isMyItinerary}
      saving={saving}
      onSave={handleSave}
      generateNotice={aiPremiumRequired && <AiGenerationUpsell onDismiss={() => setAiPremiumRequired(false)} />}
    />
  );
};

export default EditExperience;
