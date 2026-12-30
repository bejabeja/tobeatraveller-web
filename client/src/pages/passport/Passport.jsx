import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { IoChevronBackOutline } from "react-icons/io5";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  MOMENT_KINDS, findPassportMoment, PASSPORT_MOMENT_BADGE_PARAM, PASSPORT_MOMENT_COUNTRY_PARAM, PASSPORT_SHARE_MOMENT,
  PASSPORT_SHARE_ON_PHONE, PASSPORT_SHARE_PARAM, PASSPORT_SHARE_WITH_ACHIEVEMENTS, countryName, isPassportUnstarted, stampsLine,
} from "@tobeatraveller/shared";
import LoadError from "../../components/loadError/LoadError";
import CountryPickerDialog from "../../components/passport/CountryPickerDialog";
import MomentShareDialog from "../../components/passport/MomentShareDialog";
import PassportMap from "../../components/passport/PassportMap";
import PassportShareDialog from "../../components/passport/PassportShareDialog";
import { useGoBack } from "../../hooks/useGoBack";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useUserPassport } from "../../hooks/useUserPassport";
import { updateMyDeclaredCountries } from "../../services/passport";
import { selectAuthUser, selectIsAuthChecked, selectIsAuthenticated } from "../../store/auth/authSelectors";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, PASSPORT_SHARE_SOURCES, PASSPORT_VIEWERS } from "../../utils/analyticsEvents";
import NotFound from "../error/NotFound.jsx";
import CountryNames from "./CountryNames";
import PassportInvite from "./PassportInvite";
import PassportLeaderboard from "./PassportLeaderboard";
import PassportStamps from "./PassportStamps";
import PassportStart from "./PassportStart";
import "./Passport.scss";

const MAX_COMMON_COUNTRIES = 12;

// For a member looking at someone else's passport: what they share, and how
// many of theirs are still to visit, as a friendly challenge.
const CountriesInCommon = ({ comparison, language, t }) => {
  const { inCommon, onlyTheirs } = comparison;
  // Nothing to compare against: "you've been to all of theirs" would be nonsense.
  if (inCommon.length === 0 && onlyTheirs.length === 0) return null;
  const hiddenCount = inCommon.length - MAX_COMMON_COUNTRIES;
  return (
    <aside className="passport__panel passport__panel--calm">
      <h2 className="passport__panel-title">
        {inCommon.length > 0 ? t("passport.compareInCommon", { count: inCommon.length }) : t("passport.compareNone")}
      </h2>
      {inCommon.length > 0 && (
        <p className="passport__panel-text">
          {inCommon.slice(0, MAX_COMMON_COUNTRIES).map((code) => countryName(code, language)).join(" · ")}
          {hiddenCount > 0 && ` ${t("passport.moreCountries", { count: hiddenCount })}`}
        </p>
      )}
      <p className="passport__panel-text">
        {onlyTheirs.length > 0 ? t("passport.compareMissing", { count: onlyTheirs.length }) : t("passport.compareAllVisited")}
      </p>
    </aside>
  );
};

const Passport = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const authUser = useSelector(selectAuthUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isAuthChecked = useSelector(selectIsAuthChecked);
  const location = useLocation();
  const goBack = useGoBack(`/profile/${id}`);
  const { passport, loading, error, notFound, reload } = useUserPassport(id);
  const [isDeclaredOpen, setIsDeclaredOpen] = useState(false);
  const [savingDeclared, setSavingDeclared] = useState(false);
  const closeDeclared = useCallback(() => setIsDeclaredOpen(false), []);
  const isOwner = authUser?.id === id;
  const language = i18n.language;
  const [searchParams, setSearchParams] = useSearchParams();
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareWithAchievements, setShareWithAchievements] = useState(false);
  const [shareSource, setShareSource] = useState(PASSPORT_SHARE_SOURCES.PASSPORT_PAGE);
  const [moment, setMoment] = useState(null);
  const closeShare = useCallback(() => setIsShareOpen(false), []);
  const trackedViewRef = useRef(null);
  const referralCode = searchParams.get("ref");
  const shareRequest = searchParams.get(PASSPORT_SHARE_PARAM);

  // Coming from a new country or badge notification: open the card of that
  // country or badge (or the whole passport's dialog if it can't be found)
  // right away, then drop the parameters so a reload doesn't open it again.
  // From the desktop dialog's QR code, the whole passport's dialog.
  // A moment waits for the passport, which says whether it's private.
  useEffect(() => {
    if (!shareRequest || !isOwner) return;
    if (shareRequest === PASSPORT_SHARE_MOMENT && !passport) return;
    const momentFound = shareRequest === PASSPORT_SHARE_MOMENT
      ? findPassportMoment(passport, {
        countryCode: searchParams.get(PASSPORT_MOMENT_COUNTRY_PARAM),
        badgeId: searchParams.get(PASSPORT_MOMENT_BADGE_PARAM),
      })
      : null;
    if (momentFound) {
      setMoment(momentFound);
    } else {
      setShareWithAchievements(shareRequest === PASSPORT_SHARE_WITH_ACHIEVEMENTS || Boolean(searchParams.get(PASSPORT_MOMENT_BADGE_PARAM)));
      setShareSource(shareRequest === PASSPORT_SHARE_ON_PHONE ? PASSPORT_SHARE_SOURCES.QR_CODE : PASSPORT_SHARE_SOURCES.NOTIFICATION);
      setIsShareOpen(true);
    }
    setSearchParams((params) => {
      [PASSPORT_SHARE_PARAM, PASSPORT_MOMENT_COUNTRY_PARAM, PASSPORT_MOMENT_BADGE_PARAM].forEach(param => params.delete(param));
      return params;
    }, { replace: true });
  }, [shareRequest, isOwner, passport, searchParams, setSearchParams]);

  const closeMoment = useCallback(() => setMoment(null), []);
  const shareWholePassport = () => {
    setShareWithAchievements(moment?.kind === MOMENT_KINDS.BADGE);
    setShareSource(PASSPORT_SHARE_SOURCES.NOTIFICATION);
    setMoment(null);
    setIsShareOpen(true);
  };

  // Once per passport opened. `from_shared_link` is what tells a visit that
  // came from a shared image apart from browsing inside the app.
  useEffect(() => {
    if (!passport || trackedViewRef.current === id) return;
    trackedViewRef.current = id;
    trackEvent(ANALYTICS_EVENTS.PASSPORT_VIEWED, {
      viewer: isOwner ? PASSPORT_VIEWERS.OWNER : authUser ? PASSPORT_VIEWERS.MEMBER : PASSPORT_VIEWERS.ANONYMOUS,
      from_shared_link: Boolean(referralCode),
    });
  }, [passport, id, isOwner, authUser, referralCode]);

  const saveDeclared = async (codes) => {
    setSavingDeclared(true);
    try {
      await updateMyDeclaredCountries(codes);
      trackEvent(ANALYTICS_EVENTS.PASSPORT_COUNTRIES_DECLARED, { stage: PASSPORT_VIEWERS.OWNER, count: codes.length });
      setIsDeclaredOpen(false);
      reload();
    } catch {
      toast.error(t("passport.pickerSaveError"));
    } finally {
      setSavingDeclared(false);
    }
  };

  const openShare = () => {
    setShareWithAchievements(false);
    setShareSource(PASSPORT_SHARE_SOURCES.PASSPORT_PAGE);
    setIsShareOpen(true);
  };

  const title = isOwner
    ? t("passport.ownTitle")
    : passport ? t("passport.ofUser", { username: passport.owner.username }) : t("passport.title");
  usePageMeta({ title });

  // Share links (a notification, the QR code) open a dialog only the owner
  // has: signed out, typically on a phone, they sign in and come back to it.
  if (shareRequest && isAuthChecked && !isAuthenticated) {
    return <Navigate to="/login" replace state={{ redirectTo: `${location.pathname}${location.search}` }} />;
  }

  const topBar = (
    <div className="passport__bar">
      <button type="button" className="passport__back" onClick={goBack} aria-label={t("common.back")}>
        <IoChevronBackOutline aria-hidden="true" />
      </button>
      {isOwner && passport && !isPassportUnstarted(passport) && (
        <button type="button" className="btn btn--primary passport__share" onClick={openShare}>{t("passport.share")}</button>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="passport section__container" role="status" aria-busy="true" aria-label={t("common.loading")}>
        {topBar}
        <div className="skeleton passport__title-skeleton" />
        <div className="skeleton passport__map-skeleton" />
      </div>
    );
  }

  if (notFound) return <NotFound />;

  if (error || !passport) {
    return (
      <div className="passport section__container">
        {topBar}
        <h1 className="passport__title">{t("passport.title")}</h1>
        <LoadError message={t("passport.loadError")} onRetry={reload} />
      </div>
    );
  }

  const earnedCount = passport.achievements.filter(achievement => achievement.earnedAt).length;
  const declared = passport.declaredCountries ?? [];
  const declaredCodes = declared.map(country => country.code);

  return (
    <div className="passport section__container">
      {topBar}

      <header>
        <p className="passport__kicker">{isOwner ? t("passport.title") : title}</p>
        <h1 className="passport__title">
          {t("passport.countriesCount", { count: passport.countries.length })}
          {" · "}
          {stampsLine(t, earnedCount, passport.achievements.length, isOwner)}
        </h1>
      </header>

      {isOwner && isPassportUnstarted(passport) && <PassportStart onDeclare={() => setIsDeclaredOpen(true)} t={t} />}
      {passport.comparison && <CountriesInCommon comparison={passport.comparison} language={language} t={t} />}
      {!isOwner && <PassportInvite authUserId={authUser?.id} referralCode={referralCode} t={t} />}

      <div className="passport__columns">
        <section className="passport__section" aria-label={t("passport.countries")}>
          <PassportMap passport={passport} />
          {passport.countries.length > 0 ? (
            <CountryNames countries={passport.countries} language={language} t={t} />
          ) : (
            <p className="passport__hint">{isOwner ? t("passport.emptyCountriesOwn") : t("passport.emptyCountriesOther")}</p>
          )}
          {isOwner && passport.countries.length > 0 && <p className="passport__hint">{t("passport.countriesHowTo")}</p>}
        </section>

        <PassportStamps achievements={passport.achievements} language={language} t={t} />

        {(isOwner || declared.length > 0) && (
          <section className="passport__section" aria-labelledby="passport-declared">
            <h2 id="passport-declared" className="passport__section-title">
              {isOwner ? t("passport.declaredTitleOwn") : t("passport.declaredTitleOther")}
            </h2>
            {declared.length > 0 && <CountryNames countries={declared} language={language} t={t} />}
            {isOwner && (
              <>
                <p className="passport__hint">{declared.length > 0 ? t("passport.declaredHint") : t("passport.declaredEmptyOwn")}</p>
                <button type="button" className="btn btn--secondary passport__declare" onClick={() => setIsDeclaredOpen(true)}>
                  {declared.length > 0 ? t("passport.declaredEdit") : t("passport.declaredAdd")}
                </button>
              </>
            )}
          </section>
        )}

        {isOwner && <PassportLeaderboard privateCountries={passport.countries.filter((country) => country.isPrivate).length} t={t} />}
      </div>

      {isOwner && (
        <CountryPickerDialog
          isOpen={isDeclaredOpen}
          onClose={closeDeclared}
          initialSelected={declaredCodes}
          lockedCodes={passport.countries.map(country => country.code)}
          renderActions={(selected) => (
            <>
              <button type="button" className="btn btn--secondary sheet__cancel" onClick={closeDeclared} disabled={savingDeclared}>{t("common.cancel")}</button>
              <button type="button" className="btn btn--primary" onClick={() => saveDeclared(selected)} disabled={savingDeclared}>
                {savingDeclared ? "…" : t("passport.pickerSave")}
              </button>
            </>
          )}
        />
      )}

      {isOwner && (
        <MomentShareDialog
          moment={moment}
          owner={authUser}
          isOpen={Boolean(moment)}
          onClose={closeMoment}
          onShareWholePassport={shareWholePassport}
        />
      )}

      {isOwner && (
        <PassportShareDialog
          userId={id}
          isOpen={isShareOpen}
          onClose={closeShare}
          initialIncludeAchievements={shareWithAchievements}
          source={shareSource}
        />
      )}
    </div>
  );
};

export default Passport;
