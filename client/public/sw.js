// Lets the site open without a connection once it has been visited. Only its own files are kept:
// what the API answers, the photos and the map are never stored here, as they are personal or
// change all the time. Raising the version drops every copy kept by the one before.
const VERSION = "v4";
const PAGE_CACHE = `page-${VERSION}`;
const FILES_CACHE = `files-${VERSION}`;
const PAGE_URL = "/";
const SITE_FILES = [
  "/manifest.json", "/icon-192.png", "/icon-512.png", "/icon-maskable-192.png", "/icon-maskable-512.png", "/apple-touch-icon.png",
  "/logo.svg", "/logo-mark.svg", "/logo-white.svg", "/favicon.svg",
];
// Each release brings new hashed files: the oldest are let go past this many.
const MAX_KEPT_FILES = 150;
const BUILT_FILE_PATTERN = /\/assets\/[^"')\s]+/g;

const builtFilesOf = (html) => [...new Set(html.match(BUILT_FILE_PATTERN) ?? [])];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(PAGE_URL, { cache: "no-store" });
    const html = await response.clone().text();
    await (await caches.open(PAGE_CACHE)).put(PAGE_URL, response);
    await (await caches.open(FILES_CACHE)).addAll([...SITE_FILES, ...builtFilesOf(html)]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const kept = [PAGE_CACHE, FILES_CACHE];
    const names = await caches.keys();
    await Promise.all(names.filter((name) => !kept.includes(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

const letGoOfOldestFiles = async (cache) => {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_KEPT_FILES)).map((key) => cache.delete(key)));
};

// Every address of the site is the same page: the newest one when there is a connection, the
// last one seen when there is not.
const pageFirstFromNetwork = async (request) => {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(PAGE_URL, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(PAGE_URL);
    if (kept) return kept;
    throw error;
  }
};

// A built file never changes under the same name.
const keptFileFirst = async (request) => {
  const cache = await caches.open(FILES_CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    letGoOfOldestFiles(cache);
  }
  return response;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(pageFirstFromNetwork(request));
  } else if (url.pathname.startsWith("/assets/") || SITE_FILES.includes(url.pathname)) {
    event.respondWith(keptFileFirst(request));
  }
});

const PUSH_ICON = "/icon-192.png";

// The API sends the words, already in the person's language, and the page to open.
self.addEventListener("push", (event) => {
  const { title, body, path } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, icon: PUSH_ICON, data: { path } }));
});

// A page already open there comes to the front. Any other is left as it is, in case something
// was being written in it.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.path, self.location.origin).href;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const alreadyThere = pages.find((page) => page.url === url);
    await (alreadyThere ? alreadyThere.focus() : self.clients.openWindow(url));
  })());
});
