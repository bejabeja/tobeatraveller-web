import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars && typeof vars === "object" ? `${key}:${Object.values(vars).join("/")}` : key),
    i18n: { language: "es" },
  }),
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
jest.mock("../../services/vanLogs", () => ({ getVanLogEntries: jest.fn(), getVanLogStats: jest.fn(), getExchangeRates: jest.fn() }));
jest.mock("../../offline/outbox", () => ({ runOrQueue: jest.fn() }));
jest.mock("../../offline/useOutbox", () => ({
  useOutbox: () => ({ changes: [], pendingCount: 0, failedCount: 0, syncing: false }),
  useRefetchAfterSync: jest.fn(),
}));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("./VanLogStatsView", () => () => null);
jest.mock("./VanLogEntryModal", () => () => null);

import { getExchangeRates, getVanLogEntries, getVanLogStats } from "../../services/vanLogs";
import { localCalendarDay } from "@tobeatraveller/shared";
import VanLog from "./VanLog";

const entries = [
  { id: "e1", category: "fuel", amount: 60, currency: "EUR", entryDate: "2026-12-01" },
  { id: "e2", category: "food", amount: 18, currency: "CHF", entryDate: "2026-12-02" },
  { id: "e3", category: "food", amount: 27, currency: "CHF", entryDate: "2026-12-03" },
];
const stats = {
  totalsByCurrency: [{ currency: "EUR", total: 60 }, { currency: "CHF", total: 45 }],
  byCategory: [
    { category: "fuel", currency: "EUR", total: 60, count: 1 },
    { category: "food", currency: "CHF", total: 45, count: 2 },
  ],
  byCountry: [], byTrip: [], availableCurrencies: ["CHF", "EUR"],
};

beforeEach(() => {
  localStorage.clear();
  getVanLogEntries.mockResolvedValue(entries);
  getVanLogStats.mockResolvedValue(stats);
});

it("adds up spend in several currencies in the one most expenses are in, at today's rate", async () => {
  getExchangeRates.mockResolvedValue({ base: "CHF", date: "2026-12-11", rates: { CHF: 1, EUR: 1.2 } });

  render(<MemoryRouter><VanLog /></MemoryRouter>);

  expect(await screen.findByText(/vanLog.combinedTotal:CHF ≈ 95,00\sCHF/)).toBeInTheDocument();
  expect(getExchangeRates).toHaveBeenCalledWith("CHF");
});

it("keeps each currency on its own when the rates cannot be had", async () => {
  getExchangeRates.mockRejectedValue(new Error("down"));

  render(<MemoryRouter><VanLog /></MemoryRouter>);

  await screen.findByText("vanLog.sinceStart");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.queryByText(/vanLog.combinedTotal/)).not.toBeInTheDocument();
});

it("leads with what has been spent this month, with everything ever spent beside it", async () => {
  getExchangeRates.mockRejectedValue(new Error("down"));
  getVanLogEntries.mockResolvedValue([
    { id: "now", category: "fuel", amount: 40, currency: "EUR", entryDate: localCalendarDay() },
    { id: "before", category: "fuel", amount: 260, currency: "EUR", entryDate: "2020-01-10" },
  ]);
  getVanLogStats.mockResolvedValue({ ...stats, totalsByCurrency: [{ currency: "EUR", total: 300 }] });

  const { container } = render(<MemoryRouter><VanLog /></MemoryRouter>);

  expect(await screen.findByText("vanToday.monthTitle")).toBeInTheDocument();
  expect(container.querySelector(".van-log__summary-value")).toHaveTextContent("40");
  expect(screen.getByText("vanLog.sinceStart").closest(".van-log__summary-figure")).toHaveTextContent("300");
});
