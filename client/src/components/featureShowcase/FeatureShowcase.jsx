import { useState } from "react";
import { useTranslation } from "react-i18next";
import { APP_TOUR_FEATURES, toAppLanguage } from "@tobeatraveller/shared";
import { getFeatureIcon } from "../../assets/icons";
import "./FeatureShowcase.scss";

// Each feature's phone screenshot (390x845) in each of the app's languages,
// at public/images/showcase/<language>/<id>.webp (e.g. es/vanLog.webp). A
// missing one shows the feature's icon instead.
const FeatureShowcase = () => {
  const { t, i18n } = useTranslation();
  const [activeId, setActiveId] = useState(APP_TOUR_FEATURES[0].id);
  // The one screenshot that failed to load, so another tab or language
  // still tries its own.
  const [missingImage, setMissingImage] = useState(null);
  const active = APP_TOUR_FEATURES.find((feature) => feature.id === activeId);
  const ActiveIcon = getFeatureIcon(active.id);
  const image = `/images/showcase/${toAppLanguage(i18n.language)}/${active.id}.webp`;

  return (
    <section className="feature-showcase">
      <p className="feature-showcase__title">{t("home.showcaseTitle")}</p>
      <p className="feature-showcase__subtitle">{t("home.showcaseSubtitle")}</p>

      <div className="feature-showcase__tabs" role="tablist">
        {APP_TOUR_FEATURES.map(({ id, titleKey }) => {
          const Icon = getFeatureIcon(id);
          return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === activeId}
            className={`feature-showcase__tab${id === activeId ? " feature-showcase__tab--active" : ""}`}
            onClick={() => setActiveId(id)}
          >
            <Icon aria-hidden="true" /> {t(titleKey)}
          </button>
          );
        })}
      </div>

      <div className="feature-showcase__active-info">
        <p className="feature-showcase__active-desc">{t(active.descriptionKey)}</p>
      </div>

      <div className="feature-showcase__frame">
        <div className="feature-showcase__frame-notch" aria-hidden="true" />
        <div className="feature-showcase__frame-body">
          {missingImage === image ? (
            <div className="feature-showcase__placeholder" aria-hidden="true"><ActiveIcon /></div>
          ) : (
            <img
              key={image}
              src={image}
              alt={t(active.titleKey)}
              className="feature-showcase__image"
              onError={() => setMissingImage(image)}
            />
          )}
        </div>
      </div>
    </section>
  );
};

export default FeatureShowcase;
