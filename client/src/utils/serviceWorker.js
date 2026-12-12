// Only the built site: in development the files change at every save and Vite serves them itself.
export const registerServiceWorker = (nav = navigator) => {
  if (!import.meta.env.PROD || !("serviceWorker" in nav)) return;
  window.addEventListener("load", () => {
    nav.serviceWorker.register("/sw.js").catch(() => {});
  });
};
