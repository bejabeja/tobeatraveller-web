import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { IoCameraOutline, IoChevronBackOutline, IoTrashOutline } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatDate, profilePath, userFacingError } from "@tobeatraveller/shared";
import { InputForm, TextAreaForm } from "../../components/form/InputForm";
import UseCurrentLocationButton from "../../components/form/UseCurrentLocationButton";
import Notice from "../../components/notice/Notice";
import Modal from "../../components/modal/Modal";
import { useAvatarUpload } from "../../hooks/useAvatarUpload";
import { useCurrentLocation } from "../../hooks/useCurrentLocation";
import { useGoBack } from "../../hooks/useGoBack";
import { useGeocodeSearch } from "../../hooks/useGeocodeSearch";
import { checkUsernameAvailable, updateUser } from "../../services/users";
import { initAuthUser } from "../../store/auth/authActions";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { setUserInfo } from "../../store/user/userInfoActions";
import { selectMe, selectMeError } from "../../store/user/userInfoSelectors";
import Error from "../error/Error";
import { generateAvatar } from "../../utils/constants/constants";
import { updateUserSchema } from "../../utils/schemasValidation";
import "./EditProfile.scss";

// The API's answer when the name changed less than 30 days ago (e.g. from
// another tab, where the field wasn't locked yet).
const USERNAME_COOLDOWN_ERROR = "The username can only be changed";

// Counters show once a field is this full, not on every short field.
const COUNTER_FROM = 0.85;

const BACK = "back";

const EditProfile = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("editProfile.title") });
  const dispatch = useDispatch();
  const { id } = useParams();
  const userMe = useSelector(selectMe);
  const loadError = useSelector(selectMeError);
  const authUser = useSelector(selectAuthUser);
  const navigate = useNavigate();
  const goBack = useGoBack(`/profile/${id}`);

  const [errorSubmit, setErrorSubmit] = useState(null);
  // Where they meant to go when they had changes not saved: back or another page.
  const [leavingTo, setLeavingTo] = useState(null);
  const [usernameStatus, setUsernameStatus] = useState(null);
  const { avatarFile, avatarPreview, removeAvatar, handleAvatarChange, handleRemoveAvatar, handleUndoRemove } = useAvatarUpload();
  const { reverseGeocode } = useGeocodeSearch();
  const { getCurrentLocation, loading: locating } = useCurrentLocation();

  const {
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { username: "", name: "", bio: "", location: "", about: "" },
  });

  const handleUseCurrentLocation = async () => {
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch {
      toast.error(t("common.locationPermissionDeniedToast"));
      return;
    }
    try {
      const place = await reverseGeocode(coords);
      if (place) setValue("location", place.label, { shouldDirty: true, shouldValidate: true });
      else toast.error(t("common.locationErrorToast"));
    } catch {
      toast.error(t("common.locationErrorToast"));
    }
  };

  const usernameValue = useWatch({ control, name: "username" });

  useEffect(() => {
    if (authUser && String(authUser.id) !== String(id)) {
      navigate(`/profile/edit/${authUser.id}`, { replace: true });
      return;
    }
    dispatch(setUserInfo(id));
  }, [dispatch, id, authUser, navigate]);

  useEffect(() => {
    if (userMe) reset({
      username: userMe.username ?? "",
      name:     userMe.name     ?? "",
      bio:      userMe.bio      ?? "",
      location: userMe.location ?? "",
      about:    userMe.about    ?? "",
    });
  }, [userMe, reset]);

  const latestUsernameRef = useRef("");

  useEffect(() => {
    if (!usernameValue || usernameValue.length < 2 || /\s/.test(usernameValue)) { setUsernameStatus(null); return; }
    if (userMe && usernameValue === userMe.username) { setUsernameStatus(null); return; }
    setUsernameStatus("checking");
    const requestedUsername = usernameValue;
    latestUsernameRef.current = requestedUsername;
    const timer = setTimeout(async () => {
      const available = await checkUsernameAvailable(requestedUsername);
      if (latestUsernameRef.current !== requestedUsername) return;
      if (available === null) { setUsernameStatus(null); return; }
      setUsernameStatus(available ? "available" : "taken");
    }, 500);
    return () => clearTimeout(timer);
  }, [usernameValue, userMe]);

  if (!userMe && loadError) return <Error message={t("errors.profileLoad")} onRetry={() => dispatch(setUserInfo(id))} />;
  if (!userMe) return <EditProfileSkeleton />;

  const hasChanges = isDirty || !!avatarFile || removeAvatar;
  // Changed less than 30 days ago: locked until then (the API refuses it too).
  const usernameLockedUntil = userMe.usernameChangeAvailableAt;
  const usernameEdited = !usernameLockedUntil && usernameValue && usernameValue.toLowerCase() !== userMe.username?.toLowerCase();

  const saveUser = async (data) => {
    setErrorSubmit(null);
    try {
      const formData = new FormData();
      formData.append("user", JSON.stringify({ ...data, ...(removeAvatar && { removeAvatar: true }) }));
      if (avatarFile) formData.append("avatar", avatarFile);
      await updateUser(formData);
      toast.success(t("errors.profileUpdated"));
      await Promise.all([dispatch(initAuthUser()), dispatch(setUserInfo(id))]);
      navigate(`/profile/${id}`);
    } catch (err) {
      if (err.field && err.field in updateUserSchema.shape) {
        const message = err.message?.startsWith(USERNAME_COOLDOWN_ERROR) ? t("editProfile.usernameChangeLimit") : userFacingError(t, err, err.message);
        setError(err.field, { type: "server", message });
        document.getElementById(err.field)?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById(err.field)?.focus();
      } else {
        const message = userFacingError(t, err, t("errors.updateProfileFailed"));
        toast.error(message);
        setErrorSubmit(message);
      }
    }
  };

  const leave = (to) => (to === BACK ? goBack() : navigate(to));
  const requestLeave = (to) => {
    if (hasChanges) setLeavingTo(to);
    else leave(to);
  };
  const handleCancel = () => requestLeave(BACK);

  const saveDisabled = isSubmitting || usernameStatus === "taken" || usernameStatus === "checking" || !hasChanges;
  const optional = (label) => <>{label} <span className="edit-profile__optional">({t("common.optional")})</span></>;
  const profileAddress = `${window.location.host}${profilePath(usernameValue || userMe.username)}`;

  return (
    <div className="edit-profile section__container">
      <header className="edit-profile__header">
        <button type="button" className="edit-profile__back" onClick={handleCancel} aria-label={t("common.back")}>
          <IoChevronBackOutline aria-hidden="true" />
        </button>
        <h1 className="edit-profile__title">{t("editProfile.title")}</h1>
      </header>

      <form className="edit-profile__form" onSubmit={handleSubmit(saveUser)} noValidate>
        <AvatarEditor
          userMe={userMe}
          avatarPreview={avatarPreview}
          removeAvatar={removeAvatar}
          onAvatarChange={handleAvatarChange}
          onRemoveAvatar={handleRemoveAvatar}
          onUndoRemove={handleUndoRemove}
          t={t}
        />
        <InputForm name="name" label={t("editProfile.nameLabel")} control={control} type="text"
          placeholder={t("editProfile.namePlaceholder")} error={errors.name} maxLength={50} counterFrom={COUNTER_FROM} />
        <div>
          <InputForm name="username" label={t("editProfile.usernameLabel")} control={control} type="text"
            placeholder={t("editProfile.usernamePlaceholder")} error={errors.username} maxLength={50} counterFrom={COUNTER_FROM}
            inputProps={{ disabled: Boolean(usernameLockedUntil), autoCapitalize: "none", spellCheck: false }}
            right={usernameStatus && (
              <span className={`edit-profile__status edit-profile__status--${usernameStatus}`} aria-live="polite">
                {usernameStatus === "checking"  && t("common.checking")}
                {usernameStatus === "available" && t("common.available")}
                {usernameStatus === "taken"     && t("editProfile.alreadyTaken")}
              </span>
            )} />
          {usernameLockedUntil ? (
            <p className="edit-profile__hint">
              {t("editProfile.usernameLockedUntil", { date: formatDate(usernameLockedUntil, i18n.language, { day: "numeric", month: "long", year: "numeric" }) })}
            </p>
          ) : !usernameEdited && <p className="edit-profile__hint">{t("editProfile.usernameHint")}</p>}
          {/* Before saving, not after: the name is the profile's address, and the old one stops working. */}
          {usernameEdited && (
            <>
              <p className="edit-profile__hint">{t("editProfile.usernameAddress", { address: profileAddress })}</p>
              <p className="edit-profile__hint edit-profile__hint--warning">{t("editProfile.usernameChangeLimit")}</p>
            </>
          )}
        </div>
        <div>
          <InputForm name="location" label={optional(t("editProfile.whereLabel"))} control={control} type="text"
            placeholder={t("editProfile.locationPlaceholder")} error={errors.location} maxLength={50} showCounter={false} />
          <UseCurrentLocationButton onClick={handleUseCurrentLocation} loading={locating} />
        </div>
        <TextAreaForm name="bio" label={optional(t("editProfile.sectionAbout"))} control={control}
          placeholder={t("editProfile.aboutPlaceholder")} error={errors.bio} maxLength={160} counterFrom={COUNTER_FROM} />
        {/* The long text is no longer asked for: whoever wrote one can still change or empty it. */}
        {userMe.about && (
          <TextAreaForm name="about" label={optional(t("editProfile.aboutLabel"))} control={control}
            placeholder={t("editProfile.aboutPlaceholder")} error={errors.about} maxLength={1000} counterFrom={COUNTER_FROM} />
        )}

        {/* The account itself is not edited here: say where it is, asking first if something is not saved. */}
        <p className="edit-profile__hint">
          {t("editProfile.settingsPointer")}{" "}
          <Link to="/settings" onClick={(event) => { event.preventDefault(); requestLeave("/settings"); }}>
            {t("editProfile.settingsPointerLink")}
          </Link>
        </p>

        {errorSubmit && <Notice kind="error">{errorSubmit}</Notice>}

        <div className="edit-profile__footer">
          <button type="button" className="btn btn--secondary edit-profile__cancel" onClick={handleCancel}>{t("editProfile.cancel")}</button>
          <button type="submit" className="btn btn--primary" disabled={saveDisabled}>
            {isSubmitting ? t("common.saving") : t("common.saveChanges")}
          </button>
        </div>
      </form>

      <Modal
        isOpen={leavingTo !== null}
        onClose={() => setLeavingTo(null)}
        onConfirm={() => leave(leavingTo)}
        title={t("editProfile.discardChanges")}
        description={t("editProfile.discardChangesDesc")}
        confirmText={t("editProfile.discard")}
        cancelText={t("editProfile.keepEditing")}
        type="warning"
      />
    </div>
  );
};

export default EditProfile;

// ── Sub-components ─────────────────────────────────────────────────────────────

const AvatarEditor = ({ userMe, avatarPreview, removeAvatar, onAvatarChange, onRemoveAvatar, onUndoRemove, t }) => {
  const inputRef = useRef(null);
  const hasPhoto = Boolean(avatarPreview) || Boolean(userMe?.avatarUrl?.includes("res.cloudinary.com"));
  const preview = avatarPreview || userMe?.avatarUrl || generateAvatar(userMe?.username);
  const pickPhoto = () => inputRef.current?.click();

  return (
    <div className="edit-profile__avatar-editor">
      {/* A shortcut for the pointer; the button beside it is the one for the
          keyboard and screen readers, so they don't meet the same action twice. */}
      <button type="button" className={`edit-profile__photo${removeAvatar ? " edit-profile__photo--remove" : ""}`}
        onClick={pickPhoto} disabled={removeAvatar} tabIndex={-1} aria-hidden="true">
        <img className="edit-profile__avatar-img" src={preview} alt=""
          onError={(e) => { e.currentTarget.src = generateAvatar(userMe?.username); }} />
        <span className="edit-profile__avatar-badge" aria-hidden="true">
          {removeAvatar ? <IoTrashOutline /> : <IoCameraOutline />}
        </span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="edit-profile__avatar-input"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onAvatarChange(f); }} tabIndex={-1} />

      <div className="edit-profile__avatar-actions">
        {removeAvatar ? (
          <button type="button" className="btn btn--link edit-profile__avatar-action" onClick={onUndoRemove}>
            {t("editProfile.undoRemove")}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--link edit-profile__avatar-action" onClick={pickPhoto}>
              {hasPhoto ? t("editProfile.changePhoto") : t("editProfile.addPhoto")}
            </button>
            {hasPhoto && (
              <button type="button" className="edit-profile__avatar-remove" onClick={onRemoveAvatar}>
                {t("editProfile.removePhoto")}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const EditProfileSkeleton = () => (
  <div className="edit-profile section__container" aria-busy="true">
    <div className="skeleton edit-profile__title-skeleton" />
    <div className="skeleton edit-profile__photo-skeleton" />
    {[1, 2, 3].map((field) => <div key={field} className="skeleton edit-profile__field-skeleton" />)}
  </div>
);
