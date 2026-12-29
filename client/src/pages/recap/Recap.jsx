import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { IoChevronBackOutline, IoChevronForwardOutline, IoCloseOutline, IoLockClosedOutline } from "react-icons/io5";
import { RECAP_SLIDE_DURATION_MS, recapYear, summarizePassport } from "@tobeatraveller/shared";
import BrandMark from "../../components/brandMark/BrandMark";
import Notice from "../../components/notice/Notice";
import ShareImageActions from "../../components/share/ShareImageActions";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useRecap } from "../../hooks/useRecap";
import { useRecapShareImage } from "../../hooks/useRecapShareImage";
import { useUserPassport } from "../../hooks/useUserPassport";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import RecapSlide from "./RecapSlide";
import { hasPrivateToShare, storySlides, STORY_SLIDES } from "../../utils/recapStory";
import "../../components/form/TickBox.scss";
import "./Recap.scss";

const SHARE_FILE_NAME = "tobeatraveller-year.png";
// A press longer than this pauses (like other stories) instead of moving on.
const HOLD_TO_PAUSE_MS = 250;
const NO_FLAGS = 0;

// The yearly recap as full-screen stories: tap (or use the arrow keys) to go
// through it, and share the last one. Only its owner ever sees it.
const Recap = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const owner = useSelector(selectAuthUser);
  const { recap, loading: loadingRecap, error, reload } = useRecap();
  const { passport, loading: loadingPassport } = useUserPassport(owner?.id);
  // The slides are counted once both are known: none appears later in the middle of the story.
  const loading = loadingRecap || (loadingPassport && !error);
  const stamps = summarizePassport(passport, NO_FLAGS);
  const [searchParams] = useSearchParams();
  const [index, setIndex] = useState(0);
  const [isHeld, setIsHeld] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(() => document.hidden);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const pressStartRef = useRef(0);
  const wasHoldRef = useRef(false);
  const trackedOpenRef = useRef(false);
  const slides = storySlides(recap, stamps);
  const slide = slides[index];
  const isShareSlide = slide === STORY_SLIDES.SHARE;
  // Only the slides in between move on by themselves: not the share slide
  // (it waits for the user) nor the single slide of a year with nothing.
  const isTimedSlide = !isShareSlide && slide !== STORY_SLIDES.EMPTY;
  // Opted into for one share at a time, as on the passport image.
  const [includePrivate, setIncludePrivate] = useState(false);
  const shareImage = useRecapShareImage(recap, owner, isShareSlide, { includePrivate });
  useEffect(() => { if (!isShareSlide) setIncludePrivate(false); }, [isShareSlide]);
  // The share slide stays until the user leaves it; the others move on by
  // themselves as their progress bar fills (see onAnimationEnd below).
  const isPaused = isHeld || isTabHidden || isPausedByUser;

  usePageMeta({ title: t("recap.title", { year: recap?.year ?? recapYear() ?? new Date().getFullYear() }) });

  useEffect(() => {
    if (!recap?.available || trackedOpenRef.current) return;
    trackedOpenRef.current = true;
    trackEvent(ANALYTICS_EVENTS.RECAP_OPENED, { has_activity: recap.hasActivity, source: searchParams.get("from") });
  }, [recap, searchParams]);

  // Opened straight from a link there's nothing to go back to in the app
  // (the first location has the "default" key), so it leads to the passport.
  const close = useCallback(() => {
    if (location.key === "default") navigate(`/profile/${owner?.id}/passport`, { replace: true });
    else navigate(-1);
  }, [navigate, location.key, owner?.id]);
  const next = useCallback(() => setIndex(current => Math.min(current + 1, slides.length - 1)), [slides.length]);
  const previous = useCallback(() => setIndex(current => Math.max(current - 1, 0)), []);

  // A pause is for the slide it was made on: moving to another resumes.
  useEffect(() => setIsPausedByUser(false), [index]);

  useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") previous();
      else if (event.key === "Escape") close();
      // Space pauses for keyboard users, unless it is pressing the button they are on.
      else if (event.key === " " && !isShareSlide && !event.target.closest?.("button, a")) {
        event.preventDefault();
        setIsPausedByUser(paused => !paused);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, previous, close, isShareSlide]);

  // Holding a side of the screen pauses; a short press moves on. The click
  // that follows a hold is ignored, while keyboard clicks still move on.
  const startPress = () => {
    pressStartRef.current = Date.now();
    wasHoldRef.current = false;
    setIsHeld(true);
  };
  const endPress = () => {
    if (!pressStartRef.current) return;
    wasHoldRef.current = Date.now() - pressStartRef.current > HOLD_TO_PAUSE_MS;
    pressStartRef.current = 0;
    setIsHeld(false);
  };
  const tapTo = (move) => () => {
    if (wasHoldRef.current) {
      wasHoldRef.current = false;
      return;
    }
    move();
  };

  const closeButton = (
    <button type="button" className="recap__close" onClick={close} aria-label={t("recap.close")}><IoCloseOutline aria-hidden="true" /></button>
  );

  if (loading) return <div className="recap recap--message">{closeButton}<div className="recap__spinner" /></div>;
  if (error) {
    return (
      <div className="recap recap--message">
        {closeButton}
        <p>{t("recap.loadError")}</p>
        <button type="button" className="btn btn--primary" onClick={reload}>{t("common.retry")}</button>
      </div>
    );
  }
  // Out of season (reached by a link): what it will hold, and somewhere to go
  // meanwhile, instead of one line on an empty screen.
  if (!recap.available) {
    return (
      <div className="recap recap--message">
        {closeButton}
        <BrandMark className="recap__mark" />
        <h1 className="recap__message-title">{t("recap.offSeasonTitle")}</h1>
        <p>{t("recap.offSeasonText")}</p>
        <button type="button" className="btn btn--primary" onClick={() => navigate(`/profile/${owner?.id}/passport`)}>
          {t("recap.offSeasonCta")}
        </button>
      </div>
    );
  }

  return (
    <div className={`recap${isShareSlide ? " recap--share" : ""}`}>
      <div className="recap__progress" aria-hidden="true">
        {slides.map((id, position) => {
          const isCurrent = position === index && isTimedSlide;
          const fillState = isCurrent ? "current" : position <= index ? "done" : "upcoming";
          return (
            <span key={id} className="recap__progress-bar">
              <span
                className={`recap__progress-fill recap__progress-fill--${fillState}${isCurrent && isPaused ? " recap__progress-fill--paused" : ""}`}
                style={isCurrent ? { animationDuration: `${RECAP_SLIDE_DURATION_MS}ms` } : undefined}
                onAnimationEnd={isCurrent ? next : undefined}
              />
            </span>
          );
        })}
      </div>
      {closeButton}

      {isShareSlide ? (
        <section className="recap__share" aria-label={t("recap.shareTitle")}>
          {shareImage.previewUrl
            ? <img className="recap__preview" src={shareImage.previewUrl} alt={t("recap.shareTitle")} />
            : <div className="recap__preview skeleton" />}
          <div className="recap__share-side">
            <h2 className="recap__share-title">{t("recap.shareTitle")}</h2>
            {shareImage.error && <Notice kind="error">{t("passport.shareError")}</Notice>}
            {hasPrivateToShare(recap) && (
              <label className="recap__private-toggle">
                <input type="checkbox" className="tick-box" checked={includePrivate} onChange={(event) => setIncludePrivate(event.target.checked)} />
                {t("passport.shareIncludePrivate")}
              </label>
            )}
            {includePrivate
              ? <Notice kind="warning" Icon={IoLockClosedOutline}>{t("recap.cardIncludesPrivate")}</Notice>
              : <p className="recap__hint">{t("recap.cardHint")}</p>}
            <ShareImageActions
              blob={shareImage.blob}
              previewUrl={shareImage.previewUrl}
              url={shareImage.url}
              fileName={SHARE_FILE_NAME}
              shareText={t("recap.shareKicker", { year: recap.year })}
              shareLabel={t("recap.shareToStories")}
              loading={shareImage.loading}
              imageFirst
              onShared={(method) => trackEvent(ANALYTICS_EVENTS.RECAP_SHARED, { method, with_private: includePrivate })}
            />
          </div>
        </section>
      ) : (
        <section className="recap__slide" aria-live="polite">
          <RecapSlide slide={slide} recap={recap} stamps={stamps} owner={owner} language={i18n.language} t={t} />
        </section>
      )}

      {/* Tap zones like any stories viewer; the share slide keeps its own buttons usable. */}
      {!isShareSlide && (
        <>
          <button
            type="button"
            className="recap__tap recap__tap--previous"
            onPointerDown={startPress}
            onPointerUp={endPress}
            onPointerCancel={endPress}
            onPointerLeave={endPress}
            onClick={tapTo(previous)}
            aria-label={t("recap.previous")}
          >
            {index > 0 && <span className="recap__arrow"><IoChevronBackOutline aria-hidden="true" /></span>}
          </button>
          <button
            type="button"
            className="recap__tap recap__tap--next"
            onPointerDown={startPress}
            onPointerUp={endPress}
            onPointerCancel={endPress}
            onPointerLeave={endPress}
            onClick={tapTo(next)}
            aria-label={t("recap.next")}
            disabled={index === slides.length - 1}
          >
            <span className="recap__arrow"><IoChevronForwardOutline aria-hidden="true" /></span>
          </button>
        </>
      )}
      {isShareSlide && (
        <button type="button" className="recap__back" onClick={previous} aria-label={t("recap.previous")}><IoChevronBackOutline aria-hidden="true" /></button>
      )}
    </div>
  );
};

export default Recap;
