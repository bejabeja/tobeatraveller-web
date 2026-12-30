import { useEffect, useId, useState } from "react";
import { IoChevronBackOutline, IoChevronForwardOutline, IoCloseOutline, IoPause, IoPlay } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { usePrefersReducedMotion } from "../../hooks/useScreen";
import Dialog from "../dialog/Dialog";
import { STORY_LIST } from "./stories";
import StoryScene from "./StoryScene";

const STORY_DURATION_MS = 4000;

// The stories over the page. They move on by themselves up to the last one, which stays with its
// link; whoever asked for less motion sees how each one ends and moves on by hand.
const StoryViewer = ({ index, onShow, onClose }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const isStill = usePrefersReducedMotion();
  const [isPaused, setIsPaused] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [timesReplayed, setTimesReplayed] = useState(0);
  const { id, titleKey, textKey, linkKey, path } = STORY_LIST[index];
  const isFirst = index === 0;
  const isLast = index === STORY_LIST.length - 1;
  const isStopped = isPaused || hasEnded;

  // A pause is for the story it was made on.
  useEffect(() => {
    setIsPaused(false);
    setHasEnded(false);
  }, [index]);

  const previous = () => { if (!isFirst) onShow(index - 1); };
  const next = () => { if (!isLast) onShow(index + 1); };
  const finish = () => (isLast ? setHasEnded(true) : next());
  const togglePlay = () => {
    if (!hasEnded) return setIsPaused((paused) => !paused);
    setHasEnded(false);
    return setTimesReplayed((times) => times + 1);
  };
  // On the page and not on the window: a tap on its text takes the focus out of the buttons.
  useEffect(() => {
    const moveWithArrows = ({ key }) => {
      if (key === "ArrowRight" && !isLast) onShow(index + 1);
      else if (key === "ArrowLeft" && !isFirst) onShow(index - 1);
    };
    document.addEventListener("keydown", moveWithArrows);
    return () => document.removeEventListener("keydown", moveWithArrows);
  }, [index, isFirst, isLast, onShow]);

  const fillState = (position) => {
    if (position > index) return "upcoming";
    return position < index || isStill ? "done" : "current";
  };

  return (
    <Dialog
      portal
      onClose={onClose}
      labelledBy={titleId}
      backdropClassName="story-viewer__backdrop"
      className={`story-viewer${isPaused ? " story-viewer--paused" : ""}`}
    >
      <div className="story-viewer__progress" aria-hidden="true">
        {STORY_LIST.map((story, position) => {
          const state = fillState(position);
          const isCurrent = state === "current";
          return (
            <span key={story.id} className="story-viewer__bar">
              <span
                key={isCurrent ? timesReplayed : state}
                data-testid={isCurrent ? "story-progress" : undefined}
                className={`story-viewer__fill story-viewer__fill--${state}`}
                style={isCurrent ? { animationDuration: `${STORY_DURATION_MS}ms` } : undefined}
                onAnimationEnd={isCurrent ? finish : undefined}
              />
            </span>
          );
        })}
      </div>
      <div className="story-viewer__header">
        <div className="story-viewer__heading" aria-live="polite">
          <h2 id={titleId} className="story-viewer__title">{t(titleKey)}</h2>
          <p>{t(textKey)}</p>
        </div>
        {!isStill && (
          <button type="button" className="story-viewer__control" onClick={togglePlay} aria-label={t(isStopped ? "landing.storiesPlay" : "landing.storiesPause")}>
            {isStopped ? <IoPlay aria-hidden="true" /> : <IoPause aria-hidden="true" />}
          </button>
        )}
        <button type="button" className="story-viewer__control" onClick={onClose} aria-label={t("common.close")}><IoCloseOutline aria-hidden="true" /></button>
      </div>
      <div className="story-viewer__stage">
        <StoryScene key={`${id}-${timesReplayed}`} story={id} isPlaying={!isStill} />
        <button type="button" className="story-viewer__tap" onClick={previous} disabled={isFirst} aria-label={t("recap.previous")}>
          <IoChevronBackOutline aria-hidden="true" />
        </button>
        <button type="button" className="story-viewer__tap story-viewer__tap--next" onClick={next} disabled={isLast} aria-label={t("recap.next")}>
          <IoChevronForwardOutline aria-hidden="true" />
        </button>
      </div>
      <Link to={path} className="btn btn--outline story-viewer__link">{t(linkKey)}</Link>
    </Dialog>
  );
};

export default StoryViewer;
