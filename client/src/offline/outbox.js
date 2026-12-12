import { createOutbox, executeChange } from "@tobeatraveller/shared";
// The global instance src/i18n.js sets up; importing that module instead would run its setup
// wherever the queue is used.
import i18next from "i18next";

// localStorage can be missing or full (private browsing, a blocked site): the queue then
// lives only in memory for this visit, which the shared outbox already tolerates.
const browserStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

const outbox = createOutbox({
  storage: browserStorage,
  randomId: () => crypto.randomUUID(),
  executeChange,
  offlineEditingLockedMessage: () => i18next.t("offline.editingIsPremium"),
});

export const {
  subscribe: subscribeOutbox,
  getState: getOutboxState,
  load: loadOutbox,
  clear: clearOutbox,
  setOfflineEditingEnabled,
  setOnline: setOutboxOnline,
  sync: syncOutbox,
  runOrQueue,
  retryAllFailedChanges,
  discardChange,
  newEntityId,
} = outbox;
