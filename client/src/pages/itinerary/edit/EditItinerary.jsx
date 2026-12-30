import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../../hooks/usePageMeta";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { isNotFoundError, ownCoverPhotoUrl, pickableTripCategory, tripSaveError } from "@tobeatraveller/shared";
import FormSkeleton from "../../../components/pageSkeleton/FormSkeleton";
import "../create/CreateItinerary.scss";
import EditSectionIndex from "./EditSectionIndex";
import { EDIT_SECTIONS } from "./editSections";
import Error from "../../error/Error";
import NotFound from "../../error/NotFound";
import Modal from "../../../components/modal/Modal";
import { useGoBack } from "../../../hooks/useGoBack";
import { getItineraryById, updateItinerary } from "../../../services/itinerary";
import {
  loadMyUserInfo,
  setUserInfo,
} from "../../../store/user/userInfoActions";
import { selectAuthUser } from "../../../store/auth/authSelectors";
import { selectMe } from "../../../store/user/userInfoSelectors";
import { createItinerarySchema, EXISTING_ITINERARY_VISIBILITY_FALLBACK } from "../../../utils/schemasValidation";
import BasicInfoForm from "../sectionsForm/BasicInfoForm";
import BudgetForm from "../sectionsForm/BudgetForm";
import DatesForm from "../sectionsForm/DatesForm";
import GalleryUpload from "../sectionsForm/GalleryUpload";
import ImageUpload from "../sectionsForm/ImageUpload";
import PlacesForm from "../sectionsForm/PlacesForm";
import TravellersForm from "../sectionsForm/TravellersForm";
import VisibilityForm from "../sectionsForm/VisibilityForm";

const EditItinerary = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("itinerary.editItinerary") });
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { id } = useParams();
  const { hash } = useLocation();
  const userMe = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  // Your trips live in your profile.
  const myTripsPath = `/profile/${authUser?.id}`;
  // Leaving without saving goes back where the person was; their trips only when there is nowhere to go back to.
  const leave = useGoBack(myTripsPath);

  const [itineraryData, setItineraryData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [galleryImages, setGalleryImages] = useState([]);
  const [initialGalleryImageIds, setInitialGalleryImageIds] = useState([]);
  const [days, setDays] = useState([1]);

  const isMyItinerary = () => {
    if (!userMe || !itineraryData) return false;
    return userMe.id === itineraryData.userId;
  };

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
    watch,
    setValue,
  } = useForm({
    resolver: zodResolver(createItinerarySchema),
    defaultValues: {
      imageUrl: "",
      title: "",
      destination: {
        name: "",
        label: "",
        coordinates: {
          lat: 0,
          lon: 0,
        },
      },
      description: "",
      startDate: "",
      endDate: "",
      places: [],
      budget: "",
      currency: "",
      numberOfTravellers: "",
      category: null,
      isPublic: EXISTING_ITINERARY_VISIBILITY_FALLBACK,
      vehicleType: null,
    },
  });

  const { fields, append, remove, replace, move } = useFieldArray({
    control,
    name: "places",
  });

  // #2: sync days/dates nudge (same as Create)
  const startDate = watch("startDate");
  const endDate = watch("endDate");
  const tripDays =
    startDate && endDate
      ? Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1)
      : 1;

  const lastDayWithStops = Math.max(0, ...(watch("places") ?? []).map((place) => place.dayNumber ?? 1));
  // What was about to be saved with stops past the last date, until the person says it is meant.
  const [shorterTrip, setShorterTrip] = useState(null);
  const [savingShorterTrip, setSavingShorterTrip] = useState(false);

  useEffect(() => {
    const fetchItineraryData = async () => {
      setLoadError(null);
      let response;
      try {
        response = await getItineraryById(id);
      } catch (error) {
        setLoadError(error);
        return;
      }
      const resetValues = {
        imageUrl: ownCoverPhotoUrl(response) ?? "",
        title: response.title,
        destination: {
          name: response.location.name,
          label: response.location.label,
          coordinates: {
            lat: Number(response.location.lat) || 0,
            lon: Number(response.location.lon) || 0,
          },
        },
        description: response.description,
        startDate: response.startDate.split("T")[0],
        endDate: response.endDate.split("T")[0],
        budget: response.budget ? String(Number(response.budget)) : "",
        currency: response.currency,
        numberOfTravellers: response.numberOfPeople.toString(),
        category: pickableTripCategory(response.category),
        isPublic: response.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK,
        vehicleType: response.vehicleType ?? null,
        places: response.places.map((place) => ({
          id: place.id,
          description: place.description,
          category: place.category,
          dayNumber: place.dayNumber ?? 1,
          infoPlace: {
            name: place.name,
            label: place.label,
            coordinates: {
              lat: Number(place.latitude) || 0,
              lon: Number(place.longitude) || 0,
            },
          },
        })),
      };
      reset(resetValues);
      setItineraryData(response);
      setGalleryImages(response.images ?? []);
      setInitialGalleryImageIds((response.images ?? []).map((image) => image.id));
      const existingDays = response.places.length > 0
        ? [...new Set(response.places.map((p) => p.dayNumber ?? 1))].sort((a, b) => a - b)
        : [1];
      setDays(existingDays);
    };
    fetchItineraryData();
  }, [id, loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once per trip; reloading would undo the person's edits

  // Opened on one part, such as "Add places" from a trip without any: it goes there once the trip has loaded.
  useEffect(() => {
    if (!itineraryData) return;
    const sectionId = hash.slice(1);
    if (!EDIT_SECTIONS.some((section) => section.id === sectionId)) return;
    const section = document.getElementById(sectionId);
    section?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    section?.focus({ preventScroll: true });
  }, [itineraryData, hash]);

  const editItinerary = async (data) => {
    if (data.isPublic) {
      const emptyDays = days.filter(
        (d) => !data.places.some((p) => (p.dayNumber ?? 1) === d)
      );
      if (emptyDays.length > 0) {
        toast.error(
          t("createItinerary.emptyDaysDesc", { days: emptyDays.join(", "), count: emptyDays.length })
        );
        return;
      }
    }

    const body = {
      userId: userMe.id,
      title: data.title,
      description: data.description,
      location: {
        name: data.destination.name,
        label: data.destination.label,
        lat: data.destination.coordinates.lat,
        lon: data.destination.coordinates.lon,
      },
      startDate: data.startDate,
      endDate: data.endDate,
      budget: data.budget,
      currency: data.currency,
      numberOfPeople: Number(data.numberOfTravellers),
      places: data.places.map((place, index) => ({
        id: place.id,
        description: place.description,
        category: place.category || "other",
        orderIndex: index,
        dayNumber: place.dayNumber ?? 1,
        infoPlace: {
          name: place.infoPlace.name,
          label: place.infoPlace.label ?? place.infoPlace.name,
          lat: place.infoPlace.coordinates?.lat ?? 0,
          lon: place.infoPlace.coordinates?.lon ?? 0,
        },
      })),
      category: data.category || null,
      isPublic: data.isPublic,
      vehicleType: data.vehicleType ?? null,
      keepImageIds: galleryImages.filter((image) => !(image instanceof File)).map((image) => image.id),
      ...(coverRemoved && !imageFile && watch("imageUrl") && { removePhoto: true }),
    };

    const formData = new FormData();
    formData.append("file", imageFile);
    galleryImages.filter((image) => image instanceof File).forEach((file) => formData.append("images", file));
    formData.append("itinerary", JSON.stringify(body));

    await toast.promise(updateItinerary(id, formData), {
      loading: t("common.saveChanges") + "...",
      success: t("itinerary.updatedSuccess"),
      error: (error) => tripSaveError(t, error, t("errors.somethingWrong")),
    });
    dispatch(setUserInfo(userMe.id));
    dispatch(loadMyUserInfo(userMe.id));
    // A private trip that just got its first places can be published now: the trip offers it in one tap.
    const gotItsFirstPlaces = !data.isPublic && itineraryData.places.length === 0 && data.places.length > 0;
    navigate(`/itinerary/${id}`, gotItsFirstPlaces ? { state: { justPublished: true } } : undefined);
  };

  const save = async (data) => {
    try {
      await editItinerary(data);
    } catch {
      // editItinerary already told the person why.
    }
  };

  const saveShorterTrip = async () => {
    setSavingShorterTrip(true);
    await save(shorterTrip);
    setSavingShorterTrip(false);
    setShorterTrip(null);
  };

  const galleryChanged = () => {
    const keptIds = galleryImages.filter((image) => !(image instanceof File)).map((image) => image.id);
    const hasNewFiles = galleryImages.some((image) => image instanceof File);
    return hasNewFiles || keptIds.length !== initialGalleryImageIds.length;
  };

  const handleCancel = () => {
    if (isDirty || imageFile || coverRemoved || galleryChanged()) setShowExitConfirm(true);
    else leave();
  };

  // Asking again cannot bring back a trip that does not exist or is private.
  if (isNotFoundError(loadError)) return <NotFound message={t("errors.itineraryNotFoundOrPrivate")} />;
  if (loadError) return <Error message={t("errors.itineraryLoad")} onRetry={() => setLoadAttempt((count) => count + 1)} />;

  if (!itineraryData) {
    return (
      <section className="edit-trip section__container">
        <h1 className="form__title">{t("itinerary.editItinerary")}</h1>
        <FormSkeleton />
      </section>
    );
  }

  return (
    <section className="edit-trip section__container">
      <h1 className="form__title">{t("itinerary.editItinerary")}</h1>

      <form className="form__container" onSubmit={(e) => e.preventDefault()} noValidate>
        <EditSectionIndex sections={EDIT_SECTIONS} />
        <div id="edit-basic" className="edit-section" tabIndex={-1}>
          <BasicInfoForm control={control} errors={errors} />
        </div>
        <div id="edit-dates" className="edit-section" tabIndex={-1}>
          <DatesForm
            control={control}
            errors={errors}
            watch={watch}
            setValue={setValue}
            lastDayWithStops={lastDayWithStops}
          />
        </div>
        <div id="edit-photos" className="edit-section" tabIndex={-1}>
          <ImageUpload
            onUpload={(file) => { setImageFile(file); setCoverRemoved(!file); }}
            imageUrl={watch("imageUrl")}
          />
          <GalleryUpload images={galleryImages} onChange={setGalleryImages} />
        </div>
        <div id="edit-places" className="edit-section" tabIndex={-1}>
          <PlacesForm
            title={t("itinerary.places")}
            control={control}
            errors={errors}
            fields={fields}
            append={append}
            remove={remove}
            replace={replace}
            move={move}
            destination={watch("destination")}
            days={days}
            setDays={setDays}
            isPublic={watch("isPublic")}
            tripDays={tripDays}
            category={watch("category")}
            numberOfTravellers={watch("numberOfTravellers")}
            budget={watch("budget")}
            currency={watch("currency")}
          />
        </div>
        <div id="edit-budget" className="edit-section" tabIndex={-1}>
          <BudgetForm control={control} errors={errors} tripDays={tripDays} setValue={setValue} />
          <TravellersForm control={control} errors={errors} />
        </div>
        <div id="edit-visibility" className="edit-section" tabIndex={-1}>
          <VisibilityForm control={control} />
        </div>
        {isMyItinerary() && (
          <div className="form__cta form__cta--sticky">
            <button type="button" className="btn btn--ghost" onClick={handleCancel}>
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              onClick={handleSubmit((data) => (lastDayWithStops > tripDays ? setShorterTrip(data) : save(data)))}
            >
              {t("common.saveChanges")}
            </button>
          </div>
        )}
      </form>
      <Modal
        isOpen={Boolean(shorterTrip)}
        onClose={() => setShorterTrip(null)}
        onConfirm={saveShorterTrip}
        loading={savingShorterTrip}
        title={t("itineraryForm.stopsAfterEndTitle")}
        description={t("itineraryForm.stopsAfterEnd", { day: lastDayWithStops })}
        confirmText={t("itineraryForm.saveAnyway")}
        cancelText={t("common.back")}
      />
      <Modal
        isOpen={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        onConfirm={leave}
        title={t("editProfile.discardChanges")}
        description={t("editProfile.discardChangesDesc")}
        confirmText={t("common.discard")}
        type="danger"
      />
    </section>
  );
};

export default EditItinerary;
