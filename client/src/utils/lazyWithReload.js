import { lazy } from "react";

const RELOAD_MARK_KEY = "chunk-reload-at";
const RELOAD_GRACE_MS = 10_000;

const CHUNK_LOAD_ERROR = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading chunk .+ failed|ChunkLoadError/i;

export const isChunkLoadError = (error) => CHUNK_LOAD_ERROR.test(`${error?.name} ${error?.message}`);

const reloadedJustNow = () => {
  try {
    return Date.now() - Number(sessionStorage.getItem(RELOAD_MARK_KEY)) < RELOAD_GRACE_MS;
  } catch {
    return true;
  }
};

const markReload = () => {
  try {
    sessionStorage.setItem(RELOAD_MARK_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
};

// A tab left open across a deploy asks for page files that no longer exist. One reload brings the
// new ones; the mark keeps a page that is really broken from reloading in a loop.
export const loadOrReload = (importer) => importer().catch((error) => {
  if (!isChunkLoadError(error) || reloadedJustNow() || !markReload()) throw error;
  window.location.reload();
  return new Promise(() => {});
});

export const lazyWithReload = (importer) => lazy(() => loadOrReload(importer));
