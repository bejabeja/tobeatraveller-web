import { render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars?.currency ? `${key}:${vars.currency}` : key) }) }));
let mockRates = null;
jest.mock("../../hooks/useExchangeRates", () => ({ useExchangeRates: (base) => (base ? mockRates : null) }));

import VanLogStatsView from "./VanLogStatsView";

const STATS = { byCategory: [], byCountry: [], byTrip: [] };
const FILTERS = { dateFrom: "", dateTo: "", country: "", itineraryId: "" };
const expense = (entryDate, amount, currency = "EUR", extra = {}) => ({ id: `${entryDate}-${amount}`, category: "food", entryDate, amount, currency, ...extra });
const renderStats = (entries) => render(
  <VanLogStatsView entries={entries} stats={STATS} filters={FILTERS} myItineraries={[]} language="es" categoryLabel={(c) => c} />
);

afterEach(() => { mockRates = null; });

// Regression: with expenses in two currencies there was no total at all, only one per currency.
it("adds every currency up in the main one, at today's rate", () => {
  mockRates = { base: "EUR", date: "2026-12-11", rates: { EUR: 1, GBP: 0.5 } };

  renderStats([expense("2026-03-01", 100), expense("2026-03-02", 20), expense("2026-03-03", 50, "GBP")]);

  expect(screen.getByText("vanLog.combinedTotal:EUR")).toBeInTheDocument();
  expect(screen.getByText(/220/)).toBeInTheDocument();
});

it("shows no total in one currency while the rates cannot be had", () => {
  renderStats([expense("2026-03-01", 100), expense("2026-03-03", 50, "GBP")]);

  expect(screen.queryByText(/vanLog.combinedTotal/)).not.toBeInTheDocument();
});

// Regression: there was no way to know the consumption or what a km costs.
it("gives the consumption and the fuel per km from the odometer of the fill-ups", () => {
  renderStats([
    expense("2026-03-01", 80, "EUR", { category: "fuel", odometerKm: 10000, pricePerLiter: 1.6 }),
    expense("2026-03-08", 80, "EUR", { category: "fuel", odometerKm: 11000, pricePerLiter: 1.6 }),
  ]);

  expect(screen.getByText("vanLog.fuelEconomyKm")).toBeInTheDocument();
  expect(screen.getByText("vanLog.fuelEconomyConsumption").nextSibling).toHaveTextContent("5,0");
  expect(screen.getByText("vanLog.fuelEconomyCostPerKm")).toBeInTheDocument();
});

// Regression: "By month and country" showed no month while there were expenses in only one.
it("shows the chart also with a single bar", () => {
  renderStats([expense("2026-03-01", 100)]);

  expect(screen.getByRole("img")).toBeInTheDocument();
});
