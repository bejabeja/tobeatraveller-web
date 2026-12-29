import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => {
      const values = vars && typeof vars === "object" ? Object.values(vars) : [];
      return values.length > 0 ? `${key}:${values.join(",")}` : key;
    },
    i18n: { resolvedLanguage: "en" },
  }),
}));

import VanToday from "./VanToday";

const EUR = (total) => [{ currency: "EUR", total }];
const SUMMARY = {
  monthTotals: EUR(412.3), monthCombinedTotal: null,
  allTotals: EUR(3870), allCombinedTotal: null, allMainCurrency: "EUR",
  shoppingCount: 4, shoppingNames: ["Bread", "Apples", "Milk", "Salt"],
};
const OIL = { id: "oil", kind: "oil", label: null, status: "soon", daysLeft: 14, kmLeft: null };

const Where = () => {
  const { pathname, state } = useLocation();
  return <p>{`at ${pathname} ${JSON.stringify(state)}`}</p>;
};

const renderToday = ({ summary, vehicleData = { vehicle: {}, reminders: [OIL] }, levels = { water: 50 } } = {}) => render(
  <MemoryRouter initialEntries={["/"]}>
    <Routes>
      <Route path="/" element={<VanToday summary={{ ...SUMMARY, ...summary }} vehicleData={vehicleData} levels={levels} />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

const figure = (label) => screen.getByRole("link", { name: new RegExp(`^${label}`) });

describe("VanToday", () => {
  it("shows the month, with everything spent so far under it", () => {
    renderToday();

    expect(figure("vanToday.monthTitle")).toHaveTextContent("€412.30");
    expect(figure("vanToday.monthTitle")).toHaveTextContent("vanToday.inTotal:€3,870.00");
    expect(figure("vanToday.monthTitle")).toHaveAttribute("href", "/van-log");
  });

  it("shows a month without expenses as zero in the currency they use", () => {
    renderToday({ summary: { monthTotals: [] } });

    expect(figure("vanToday.monthTitle")).toHaveTextContent("€0.00");
  });

  it("shows a month spent in several currencies in one, or each on its own without the rates", () => {
    const monthTotals = [{ currency: "EUR", total: 100 }, { currency: "CHF", total: 50.5 }];
    const { unmount } = renderToday({ summary: { monthTotals, monthCombinedTotal: { total: 95, currency: "CHF" } } });
    expect(screen.getByText("≈ CHF 95.00")).toBeInTheDocument();
    unmount();

    renderToday({ summary: { monthTotals } });

    expect(screen.getByText(/€100\.00 · .*50\.50/)).toBeInTheDocument();
  });

  // Regression-in-waiting: "nothing spent" must not be said when the answer could not be loaded.
  it("says what could not be loaded is not available, each on its own", () => {
    renderToday({ summary: { monthTotals: null, shoppingCount: null }, vehicleData: null });

    expect(screen.getAllByText("vanToday.unavailable")).toHaveLength(3);
    expect(figure("vanLevels.water")).toHaveTextContent("vanLevels.step50");
  });

  it("names the first things to buy", () => {
    renderToday();

    expect(figure("vanToday.toBuyTitle")).toHaveTextContent("vanToday.things:4");
    expect(figure("vanToday.toBuyTitle")).toHaveTextContent("Bread, Apples, Milk");
    expect(figure("vanToday.toBuyTitle")).toHaveAttribute("href", "/supplies");
  });

  it("shows the most urgent reminder and how long is left", () => {
    renderToday();

    expect(figure("vanToday.nextReminder")).toHaveTextContent("vehicle.kind.oil");
    expect(figure("vanToday.nextReminder")).toHaveTextContent("in 2 weeks");
  });

  it("counts by km when the van has already done them, though the date is still far", () => {
    renderToday({ vehicleData: { vehicle: {}, reminders: [{ ...OIL, status: "overdue", daysLeft: 90, kmLeft: -500 }] } });

    expect(figure("vanToday.nextReminder")).toHaveTextContent("vanToday.kmOver:500");
  });

  it("opens the form to add a reminder when there is none", async () => {
    renderToday({ vehicleData: { vehicle: {}, reminders: [] } });

    await userEvent.click(figure("vanToday.nextReminder"));

    expect(screen.getByText('at /vehicle {"quickAdd":true}')).toBeInTheDocument();
  });

  it("goes straight to adding an expense", async () => {
    renderToday();

    await userEvent.click(screen.getByRole("link", { name: "vanToday.addExpense" }));

    expect(screen.getByText('at /van-log {"quickAdd":true}')).toBeInTheDocument();
  });
});
