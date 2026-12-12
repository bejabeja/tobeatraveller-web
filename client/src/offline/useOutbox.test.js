import { act, renderHook, waitFor } from "@testing-library/react";

jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared"),
  executeChange: jest.fn(),
}));

import { CHANGE_KINDS, COLLECTIONS, executeChange } from "@tobeatraveller/shared";
import { clearOutbox, getOutboxState, runOrQueue, setOfflineEditingEnabled } from "./outbox";
import { useOutboxSync } from "./useOutbox";

const USER_ID = "user-1";

// jsdom has no crypto.randomUUID, which every browser the site supports does.
let idCounter = 0;
Object.defineProperty(globalThis.crypto, "randomUUID", { configurable: true, value: () => `uuid-${++idCounter}` });

const setBrowserOnline = (online) => {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
};

const vanLogCreate = {
  collection: COLLECTIONS.VAN_LOG,
  kind: CHANGE_KINDS.CREATE,
  entityId: "entry-1",
  payload: { id: "entry-1", amount: 12 },
};

beforeEach(async () => {
  await clearOutbox();
  localStorage.clear();
  executeChange.mockReset();
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
});

it("keeps an expense saved without a connection in the browser and sends it once the connection is back", async () => {
  executeChange.mockResolvedValue({ id: "entry-1" });
  renderHook(() => useOutboxSync(USER_ID, true));
  await waitFor(() => expect(getOutboxState().userId).toBe(USER_ID));
  act(() => setBrowserOnline(false));

  const { queued } = await runOrQueue(vanLogCreate);

  expect(queued).toBe(true);
  expect(executeChange).not.toHaveBeenCalled();
  expect(JSON.parse(localStorage.getItem(`offline-outbox:${USER_ID}`))).toHaveLength(1);

  act(() => setBrowserOnline(true));

  await waitFor(() => expect(getOutboxState().changes).toHaveLength(0));
  expect(executeChange).toHaveBeenCalledWith(expect.objectContaining({ entityId: "entry-1" }));
});

it("does not keep changes without a connection for whoever cannot save offline, and says why", async () => {
  renderHook(() => useOutboxSync(USER_ID, false));
  await waitFor(() => expect(getOutboxState().userId).toBe(USER_ID));
  act(() => setBrowserOnline(false));

  await expect(runOrQueue(vanLogCreate)).rejects.toMatchObject({ offlineEditingLocked: true });
  expect(getOutboxState().changes).toHaveLength(0);
});

// Regression: opened without a connection, the plan never loads, so the free beta looked
// like a plan without offline saving and the expense was refused.
it("keeps saving offline when the page opens without a connection, as on the last visit", async () => {
  const lastVisit = renderHook(() => useOutboxSync(USER_ID, true));
  await waitFor(() => expect(getOutboxState().userId).toBe(USER_ID));
  lastVisit.unmount();
  setOfflineEditingEnabled(false);
  act(() => setBrowserOnline(false));

  renderHook(() => useOutboxSync(USER_ID, null));
  const { queued } = await runOrQueue(vanLogCreate);

  expect(queued).toBe(true);
});
