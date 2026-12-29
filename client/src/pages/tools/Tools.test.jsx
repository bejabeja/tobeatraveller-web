import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let mockToday;
let mockStatus;
let mockSummary;
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars && typeof vars === "object" ? `${key}:${Object.values(vars).join("/")}` : key),
    i18n: { language: "en" },
  }),
}));
jest.mock("../../hooks/useVanToday", () => ({ useVanToday: () => mockToday }));
jest.mock("../../hooks/useVanStatus", () => ({ useVanStatus: () => mockStatus }));
jest.mock("../../hooks/useToolsSummary", () => ({ useToolsSummary: () => mockSummary }));
jest.mock("../../hooks/usePageMeta.js", () => ({ usePageMeta: jest.fn() }));
jest.mock("../../utils/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("../../components/offlineNotice/OfflineNotice", () => () => null);

import { trackEvent } from "../../utils/analytics";
import Tools from "./Tools";

const tool = (name) => screen.getByRole("link", { name: new RegExp(name) });
const renderTools = () => render(<MemoryRouter><Tools /></MemoryRouter>);

beforeEach(() => {
  mockToday = { loading: false, summary: { monthTotals: [], allTotals: [{ currency: "EUR", total: 140 }], allMainCurrency: "EUR", shoppingCount: 4 } };
  mockStatus = { vehicleData: { vehicle: null, reminders: [] }, levels: { water: null } };
  mockSummary = {
    lists: [{ id: "a", name: "Winter", itemCount: 5, checkedCount: 5 }, { id: "b", name: "Weekend", itemCount: 23, checkedCount: 10 }],
    diaryEntries: [{ entryDate: "2026-09-26", location: { name: "Sagres" } }],
  };
});

it("says how each tool is today", () => {
  renderTools();

  expect(tool("nav.vanLog")).toHaveTextContent("tools.spending:€0/€140");
  expect(tool("nav.supplies")).toHaveTextContent("vanToday.shoppingCount:4 · tools.waterUnknown");
  expect(tool("nav.lifeDiary")).toHaveTextContent("tools.lastEntryAt:Sagres/Sep 26");
  expect(tool("nav.vehicle")).toHaveTextContent("tools.noVan");
});

it("speaks of the list that still has things to get ready", () => {
  renderTools();

  expect(tool("nav.packingChecklist")).toHaveTextContent("tools.listProgress:Weekend/10/23");
});

it("invites whoever has nothing yet to start with each one", () => {
  mockToday.summary = { monthTotals: [], allTotals: [], shoppingCount: 0 };
  mockSummary = { lists: [], diaryEntries: [] };

  renderTools();

  expect(tool("nav.vanLog")).toHaveTextContent("tools.noSpending");
  expect(tool("nav.packingChecklist")).toHaveTextContent("tools.noLists");
  expect(tool("nav.lifeDiary")).toHaveTextContent("tools.noDiary");
});

it("opens every tool even when its figure can't be known", () => {
  mockToday.summary = { monthTotals: null, allTotals: null, shoppingCount: null };
  mockStatus = { vehicleData: null, levels: null };
  mockSummary = { lists: null, diaryEntries: null };

  renderTools();

  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href")))
    .toEqual(["/van-log", "/supplies", "/packing-checklist", "/life-diary", "/vehicle"]);
});

it("counts which tool is opened", () => {
  renderTools();

  fireEvent.click(tool("nav.supplies"));

  expect(trackEvent).toHaveBeenCalledWith("tool_opened_from_tab_bar", { tool: "/supplies" });
});
