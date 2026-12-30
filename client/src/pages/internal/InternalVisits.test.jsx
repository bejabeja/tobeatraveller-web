import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("../../services/siteVisits", () => ({ getSiteVisits: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ onRetry }) => <button onClick={onRetry}>retry</button>);

import { getSiteVisits } from "../../services/siteVisits";
import InternalVisits from "./InternalVisits";

const report = {
  status: "ready",
  days: [{ day: "2026-12-30", visitors: 40, signups: 3 }, { day: "2026-12-29", visitors: 5, signups: 0 }],
  referrers: [{ name: "instagram.com", visitors: 30 }, { name: null, visitors: 12 }],
  countries: [{ name: "ES", visitors: 41 }, { name: "Others", visitors: 4 }],
  devices: [{ name: "mobile", visitors: 45 }],
};

const rowOf = (text) => screen.getByText(text).closest("tr");

describe("InternalVisits", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows the visitors and the new accounts of each day, and of all of them", async () => {
    getSiteVisits.mockResolvedValue(report);

    render(<InternalVisits />);

    expect((await screen.findByText("admin.signupsTotal")).closest("tr")).toHaveTextContent("453");
    expect(rowOf(/30 dic/)).toHaveTextContent("403");
    expect(rowOf(/29 dic/)).toHaveTextContent("50");
  });

  it("says where they come from, those with no known place too", async () => {
    getSiteVisits.mockResolvedValue(report);

    render(<InternalVisits />);

    expect((await screen.findByText("instagram.com")).closest("tr")).toHaveTextContent("30");
    expect(rowOf("admin.visitsDirect")).toHaveTextContent("12");
    expect(rowOf(/España/)).toHaveTextContent("41");
    expect(rowOf("admin.visitsOthers")).toHaveTextContent("4");
  });

  it.each([["not_configured", "admin.visitsNotConfigured"], ["refused", "admin.visitsRefused"]])("says what to fix when it is %s, and lets the team check again", async (status, message) => {
    getSiteVisits.mockResolvedValueOnce({ status }).mockResolvedValueOnce(report);

    render(<InternalVisits />);
    expect(await screen.findByText(message)).toBeInTheDocument();
    fireEvent.click(screen.getByText("common.retry"));

    expect(await screen.findByText("instagram.com")).toBeInTheDocument();
  });

  it("offers to try again when the visits cannot be loaded", async () => {
    getSiteVisits.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(report);

    render(<InternalVisits />);
    fireEvent.click(await screen.findByText("retry"));

    expect(await screen.findByText("instagram.com")).toBeInTheDocument();
  });
});
