import { useEffect } from "react";
import { useTranslation } from "react-i18next";

const SITE_NAME = "ToBeATraveller";
const DEFAULT_IMAGE_PATH = "/images/share-default.jpg";
const DESCRIPTION_MAX_LENGTH = 160;

const setMetaTag = (key, content, attr = "name") => {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content ?? "");
};

const applyMeta = ({ title, description, image, type, url }) => {
  document.title = title;
  setMetaTag("description", description);
  setMetaTag("og:title", title, "property");
  setMetaTag("og:description", description, "property");
  setMetaTag("og:type", type, "property");
  setMetaTag("og:url", url, "property");
  setMetaTag("og:image", image, "property");
  setMetaTag("twitter:card", "summary_large_image");
  setMetaTag("twitter:title", title);
  setMetaTag("twitter:description", description);
  setMetaTag("twitter:image", image);
};

const defaultImage = () => `${window.location.origin}${DEFAULT_IMAGE_PATH}`;

const applySiteMeta = (t) => applyMeta({
  title: t("pageMeta.title"),
  description: t("pageMeta.description"),
  image: defaultImage(),
  type: "website",
  url: window.location.origin,
});

export const usePageMeta = ({ title, description, image, type = "website" }) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!title) return;

    applyMeta({
      title: `${title} - ${SITE_NAME}`,
      description: description?.slice(0, DESCRIPTION_MAX_LENGTH) ?? "",
      image: image || defaultImage(),
      type,
      url: window.location.href,
    });

    return () => applySiteMeta(t);
  }, [title, description, image, type, t]);
};

// The home page is named as the site itself, in the language of the reader and not in the one of index.html.
export const useSiteMeta = () => {
  const { t } = useTranslation();
  useEffect(() => applySiteMeta(t), [t]);
};
