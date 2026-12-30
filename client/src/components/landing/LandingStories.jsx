import { useState } from "react";
import { IoPlay } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { STORY_LIST } from "./stories";
import StoryScene from "./StoryScene";
import StoryViewer from "./StoryViewer";
import "./LandingStories.scss";

const LandingStories = () => {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState(null);
  const [seen, setSeen] = useState([]);
  const nextToSee = STORY_LIST.find(({ id }) => !seen.includes(id))?.id;

  const show = (index) => {
    setOpenIndex(index);
    setSeen((ids) => [...ids, STORY_LIST[index].id]);
  };

  return (
    <section className="stories">
      <h2 className="landing__heading">{t("landing.storiesTitle")}</h2>
      <p className="landing__lead">{t("landing.storiesText")}</p>
      <ul className="stories__list">
        {STORY_LIST.map(({ id, titleKey }, index) => (
          <li key={id}>
            <button type="button" className="stories__open" onClick={() => show(index)}>
              <span className={`stories__ring${id === nextToSee ? " stories__ring--next" : ""}`}>
                <span className="stories__cover">
                  <StoryScene story={id} />
                  <span className="stories__play" aria-hidden="true"><IoPlay /></span>
                </span>
              </span>
              <span className="stories__name">{t(titleKey)}</span>
            </button>
          </li>
        ))}
      </ul>
      {openIndex !== null && <StoryViewer index={openIndex} onShow={show} onClose={() => setOpenIndex(null)} />}
    </section>
  );
};

export default LandingStories;
