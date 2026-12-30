import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { DEFAULT_AI_PACE, DEFAULT_TRIP_CURRENCY, experienceDates, experienceDays, NO_TRIP_CATEGORY, isPremiumRequiredError, joinStepNote, userFacingError, placeName } from "@tobeatraveller/shared";
import { GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary } from "../../services/itineraries";
import { useGeocodeSearch } from "../../hooks/useGeocodeSearch";
import { useCurrentLocation } from "../../hooks/useCurrentLocation";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_KINDS } from "../../utils/analyticsEvents";

const SEARCH_DELAY_MS = 350;
const MIN_SEARCH_LENGTH = 2;
export const DEFAULT_EXPERIENCE_DAYS = 7;
export const MIN_DAYS = 1;
export const MAX_DAYS = 30;
export const MIN_TRAVELERS = 1;
export const MAX_TRAVELERS = 20;

// The state and actions of editing an experience (a trip planned with AI): the
// destination, the AI generation, the moments and the body sent to the API.
// Loading the saved trip and saving it stay in its page. New trips, with AI
// or not, are created in the trip form.
export const useExperienceForm = ({
  initialPhase,
  initialIsPublic,
  onGenerateStart = () => {},
  onPremiumRequired,
}) => {
  const { t, i18n } = useTranslation();
  const { searchDestinations, reverseGeocode } = useGeocodeSearch();
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();
  const ce = (key, vars) => t(`createExperience.${key}`, vars);

  const [phase, setPhase]               = useState(initialPhase);
  const [destQuery, setDestQuery]       = useState("");
  const [destination, setDestination]   = useState(null);
  const [destResults, setDestResults]   = useState([]);
  const [destSearching, setDestSearching] = useState(false);
  const [days, setDays]                 = useState(DEFAULT_EXPERIENCE_DAYS);
  const [startDate, setStartDate]       = useState(null);
  const [category, setCategory]         = useState(NO_TRIP_CATEGORY);
  const [travelers, setTravelers]       = useState(MIN_TRAVELERS);
  const [budget, setBudget]             = useState(null);
  const [currency, setCurrency]         = useState(DEFAULT_TRIP_CURRENCY);
  const [keptDescription, setKeptDescription] = useState(null);
  const [pace, setPace]                 = useState(DEFAULT_AI_PACE);
  const [intention, setIntention]       = useState("");
  const [generating, setGenerating]     = useState(false);
  const [isPublic, setIsPublic]         = useState(initialIsPublic);
  const [vehicleType, setVehicleType]   = useState(null);
  const [title, setTitle]               = useState("");
  const [steps, setSteps]               = useState([]);
  const [editingKey, setEditingKey]     = useState(null);
  const [editDraft, setEditDraft]       = useState(null);
  const [imageFile, setImageFile]       = useState(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [locQuery, setLocQuery]         = useState("");
  const [locResults, setLocResults]     = useState([]);
  const [locSearching, setLocSearching] = useState(false);

  const searchTimer = useRef(null);
  const locTimer    = useRef(null);

  // ─── Place from the device ───────────────────────────────────────────────
  const placeFromCurrentLocation = async (onPlace) => {
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch {
      toast.error(t("common.locationPermissionDeniedToast"));
      return;
    }
    try {
      const place = await reverseGeocode(coords);
      if (place) onPlace(place);
      else toast.error(t("common.locationErrorToast"));
    } catch {
      toast.error(t("common.locationErrorToast"));
    }
  };

  // ─── Destination search ──────────────────────────────────────────────────
  const handleDestInput = (value) => {
    setDestQuery(value);
    if (destination && value !== placeName(destination)) setDestination(null);
    clearTimeout(searchTimer.current);
    if (!value || value.length < MIN_SEARCH_LENGTH) { setDestResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      setDestSearching(true);
      try {
        const bias = await getLocationIfPermitted();
        setDestResults(await searchDestinations(value, bias));
      }
      catch { setDestResults([]); }
      finally { setDestSearching(false); }
    }, SEARCH_DELAY_MS);
  };

  const selectDest = (dest) => { setDestination(dest); setDestQuery(placeName(dest)); setDestResults([]); };
  const fillDestFromCurrentLocation = () => placeFromCurrentLocation(selectDest);

  // ─── AI generation ───────────────────────────────────────────────────────
  const runGenerate = async () => {
    setShowRegenConfirm(false);
    onGenerateStart();
    setGenerating(true);
    try {
      const data = await generateSmartItinerary({
        destination: destination.name, days, category,
        numberOfTravellers: travelers, budget: null, currency: DEFAULT_TRIP_CURRENCY,
        intention: intention.trim() || undefined,
        language: i18n.language,
        pace,
      });
      const generated = (data.places ?? []).map((p, i) => ({
        _key: `ai-${i}`,
        name: p.title ?? "",
        description: p.description ?? "",
        category: p.category ?? "other",
        dayNumber: p.dayNumber ?? 1,
        lat: parseFloat(p.latitude ?? p.lat ?? 0),
        lon: parseFloat(p.longitude ?? p.lng ?? 0),
        personalNote: "",
      }));
      trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.EXPERIENCE, pace, days });
      setSteps(generated);
      setBudget(data.estimatedBudget ?? null);
      setCurrency(DEFAULT_TRIP_CURRENCY);
      setPhase("review");
    } catch (error) {
      if (isPremiumRequiredError(error)) onPremiumRequired();
      else toast.error(error.message === GENERATE_TIMEOUT_MESSAGE ? ce("generateTimeout") : (userFacingError(t, error, ce("generateError"))));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = () => {
    if (!destination?.name) return;
    if (steps.length > 0) {
      setShowRegenConfirm(true);
      return;
    }
    runGenerate();
  };

  // ─── Step editing ────────────────────────────────────────────────────────
  const handleLocInput = (value) => {
    setLocQuery(value);
    clearTimeout(locTimer.current);
    if (!value || value.length < MIN_SEARCH_LENGTH) { setLocResults([]); return; }
    locTimer.current = setTimeout(async () => {
      setLocSearching(true);
      try { setLocResults(await searchDestinations(value)); }
      catch { setLocResults([]); }
      finally { setLocSearching(false); }
    }, SEARCH_DELAY_MS);
  };

  const selectLoc = (result) => {
    setEditDraft(d => ({
      ...d,
      name: d.name?.trim() || placeName(result),
      lat: result.coordinates?.lat ?? 0,
      lon: result.coordinates?.lon ?? 0,
    }));
    setLocQuery(placeName(result));
    setLocResults([]);
  };
  const fillStepFromCurrentLocation = () => placeFromCurrentLocation(selectLoc);

  const openEdit  = (step) => {
    setEditDraft({ ...step });
    setEditingKey(step._key);
    setLocQuery(step.lat || step.lon ? step.name : "");
    setLocResults([]);
  };
  const closeEdit = () => { setEditingKey(null); setEditDraft(null); setLocQuery(""); setLocResults([]); };
  const saveEdit  = () => {
    if (!editDraft) return;
    setSteps(prev => prev.map(s => s._key === editingKey ? { ...editDraft } : s));
    closeEdit();
  };
  const removeStep = (key) => { setSteps(prev => prev.filter(s => s._key !== key)); closeEdit(); };
  const addStep = () => {
    const lastDay = steps.length > 0 ? Math.max(...steps.map(s => s.dayNumber)) : 1;
    const fresh = {
      _key: `new-${Date.now()}`, name: "", description: "", category: "other",
      dayNumber: lastDay, lat: 0, lon: 0, personalNote: "",
    };
    setSteps(prev => [...prev, fresh]);
    openEdit(fresh);
  };

  const tripLength = experienceDays(days, steps);

  // ─── Body for the API ────────────────────────────────────────────────────
  // A step loaded from a saved trip keeps its id, so the API updates it instead of making a new one.
  const buildItineraryBody = () => ({
    title: title.trim(),
    description: keptDescription ?? ce("autoDescription", { count: tripLength, destination: placeName(destination) }),
    location: {
      name: destination.name,
      label: destination.label ?? destination.name,
      lat: destination.coordinates?.lat ?? 0,
      lon: destination.coordinates?.lon ?? 0,
    },
    ...experienceDates(startDate, tripLength),
    budget: budget ?? 0, currency, numberOfPeople: travelers, category, isPublic, vehicleType,
    places: steps.filter(s => s.name.trim()).map((s, i) => ({
      id: s._id,
      description: joinStepNote(s.description, s.personalNote),
      category: s.category || "other",
      orderIndex: i, dayNumber: s.dayNumber,
      infoPlace: { name: s.name, label: s.name, lat: s.lat || 0, lon: s.lon || 0 },
    })),
  });

  const chooseCoverPhoto = (file) => {
    setImageFile(file);
    setCoverRemoved(!file);
  };

  const toFormData = (body) => {
    const formData = new FormData();
    if (imageFile) formData.append("file", imageFile);
    formData.append("itinerary", JSON.stringify(body));
    return formData;
  };

  return {
    phase, setPhase,
    destQuery, setDestQuery, destination, setDestination, destResults, destSearching,
    handleDestInput, selectDest, fillDestFromCurrentLocation, locating,
    days, setDays, tripLength, startDate, setStartDate, category, setCategory, travelers, setTravelers, budget, setBudget, currency, setCurrency, setKeptDescription,
    pace, setPace, intention, setIntention, isPublic, setIsPublic, vehicleType, setVehicleType,
    title, setTitle, steps, setSteps, chooseCoverPhoto, coverRemoved,
    generating, handleGenerate, runGenerate, showRegenConfirm, setShowRegenConfirm,
    editingKey, editDraft, setEditDraft, openEdit, closeEdit, saveEdit, removeStep, addStep,
    locQuery, locResults, locSearching, handleLocInput, selectLoc, fillStepFromCurrentLocation,
    buildItineraryBody, toFormData,
  };
};
