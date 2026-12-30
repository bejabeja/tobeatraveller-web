import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CHANGE_KINDS, CHANGE_STATUS, COLLECTIONS } from "@tobeatraveller/shared";

const USER_ID = "user-1";
let mockChanges = [];

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, fallback) => (typeof fallback === "string" ? fallback : key), i18n: { language: "es" } }),
}));
jest.mock("react-redux", () => ({
  useDispatch: () => jest.fn(),
  useSelector: (selector) => selector({ auth: { user: { id: "user-1" } }, userInfo: { myItineraries: [] } }),
}));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: (state) => state.auth.user }));
jest.mock("../../store/user/userInfoSelectors", () => ({
  selectMe: () => null,
  selectMyItineraries: (state) => state.userInfo.myItineraries,
}));
jest.mock("../../services/vanLogs", () => ({ getVanLogEntries: jest.fn(), getVanLogStats: jest.fn() }));
jest.mock("../../offline/outbox", () => ({ runOrQueue: jest.fn(() => Promise.resolve({ queued: true })) }));
jest.mock("../../offline/useOutbox", () => ({
  useOutbox: () => ({ changes: mockChanges, pendingCount: mockChanges.length, failedCount: 0, syncing: false }),
  useRefetchAfterSync: jest.fn(),
}));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("./VanLogStatsView", () => () => null);
jest.mock("./VanLogEntryModal", () => ({ entry, onDelete }) => <button type="button" onClick={() => onDelete(entry)}>delete it</button>);
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn(), custom: jest.fn(), dismiss: jest.fn() } }));

import toast from "react-hot-toast";
import { getVanLogEntries, getVanLogStats } from "../../services/vanLogs";
import { cacheSet, vanLogEntriesCacheKey } from "../../utils/offlineCache";
import VanLog from "./VanLog";

const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });
const keptEntry = { id: "entry-1", category: "fuel", title: "Gasoil en Burgos", amount: 60, currency: "EUR", entryDate: "2026-12-01" };

const renderPage = () => render(<MemoryRouter><VanLog /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  mockChanges = [];
  getVanLogEntries.mockRejectedValue(networkError());
  getVanLogStats.mockRejectedValue(networkError());
});

it("shows the expenses kept from the last visit when there is no connection, and says so", async () => {
  cacheSet(vanLogEntriesCacheKey(USER_ID), [keptEntry]);

  renderPage();

  expect(await screen.findByText("Gasoil en Burgos")).toBeInTheDocument();
  expect(screen.getByText("common.showingCachedData")).toBeInTheDocument();
});

it("lists an expense saved without a connection as waiting to be sent", async () => {
  cacheSet(vanLogEntriesCacheKey(USER_ID), [keptEntry]);
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.VAN_LOG, kind: CHANGE_KINDS.CREATE, entityId: "entry-2",
    payload: { id: "entry-2", category: "food", title: "Mercado", amount: 15, currency: "EUR", entryDate: "2026-12-02" },
    status: CHANGE_STATUS.PENDING,
  }];

  renderPage();

  expect(await screen.findByText("Mercado")).toBeInTheDocument();
  expect(screen.getByText("offline.pendingSync")).toBeInTheDocument();
});

// Regression: offline the server could not add anything up, so no total showed at all.
it("adds up the kept expenses and those waiting to be sent when there is no connection", async () => {
  cacheSet(vanLogEntriesCacheKey(USER_ID), [keptEntry]);
  mockChanges = [{
    id: "change-1", collection: COLLECTIONS.VAN_LOG, kind: CHANGE_KINDS.CREATE, entityId: "entry-2",
    payload: { id: "entry-2", category: "food", title: "Mercado", amount: 15, currency: "EUR", entryDate: "2026-12-02" },
    status: CHANGE_STATUS.PENDING,
  }];

  renderPage();

  const total = (await screen.findByText("vanLog.sinceStart")).closest(".van-log__summary-figure");
  expect(total).toHaveTextContent("75");
});

it("offers to try again when there is no connection and nothing was kept", async () => {
  renderPage();

  expect(await screen.findByRole("button", { name: "common.retry" })).toBeInTheDocument();
});

describe("deleting an expense that has not been sent yet", () => {
  const pendingCreate = {
    id: "change-1", collection: COLLECTIONS.VAN_LOG, kind: CHANGE_KINDS.CREATE, entityId: "entry-2",
    payload: { id: "entry-2", category: "food", title: "Mercado", amount: 15, currency: "EUR", entryDate: "2026-12-02" },
    status: CHANGE_STATUS.PENDING,
  };
  const deleteEntry = (title) => {
    fireEvent.click(screen.getByText(title));
    fireEvent.click(screen.getByRole("button", { name: "delete it" }));
  };

  beforeEach(() => {
    cacheSet(vanLogEntriesCacheKey(USER_ID), [keptEntry]);
    mockChanges = [pendingCreate];
  });

  // Regression: it lives only in the queue, so taking it off the loaded list left it on screen.
  it("takes it off the list at once, while it can still be undone", async () => {
    renderPage();
    await screen.findByText("Mercado");

    deleteEntry("Mercado");

    expect(screen.queryByText("Mercado")).not.toBeInTheDocument();
  });

  // Regression: undoing put the pending copy back among the loaded ones, so it showed twice.
  it("brings it back once when undone", async () => {
    renderPage();
    await screen.findByText("Mercado");
    deleteEntry("Mercado");

    act(() => { toast.custom.mock.calls.at(-1)[0].props.onUndo(); });

    expect(await screen.findAllByText("Mercado")).toHaveLength(1);
  });
});

// Regression: the title went away, and a second message about the totals came on top.
it("keeps the title and says it once when nothing could load", async () => {
  getVanLogEntries.mockRejectedValue(new Error("server"));
  getVanLogStats.mockRejectedValue(new Error("server"));

  renderPage();

  expect(await screen.findByRole("button", { name: "common.retry" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "vanLog.title" })).toBeInTheDocument();
  await act(async () => {});
  expect(toast.error).not.toHaveBeenCalled();
});

it("says the totals could not load when the list did", async () => {
  getVanLogEntries.mockResolvedValue([keptEntry]);
  getVanLogStats.mockRejectedValue(new Error("server"));

  renderPage();

  expect(await screen.findByText("Gasoil en Burgos")).toBeInTheDocument();
  expect(toast.error).toHaveBeenCalledWith("vanLog.statsLoadError");
});
