import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${Object.values(vars).join("/")}` : key) }) }));
jest.mock("../../services/users", () => ({ getLimitPressure: jest.fn() }));
jest.mock("../../components/featureLoadState/FeatureLoadState", () => ({ onRetry }) => <button onClick={onRetry}>retry</button>);

import { getLimitPressure } from "../../services/users";
import InternalLimits from "./InternalLimits";

const report = {
  members: 40,
  features: [
    { feature: "vanLogEntries", limit: 10, usersWithAny: 25, usersAtLimit: 9 },
    { feature: "packingLists", limit: 2, usersWithAny: 18, usersAtLimit: 6 },
  ],
};

describe("InternalLimits", () => {
  beforeEach(() => jest.clearAllMocks());

  it("shows, for each limited tool, how many free members use it and how many already reach the limit", async () => {
    getLimitPressure.mockResolvedValue(report);

    render(<InternalLimits />);

    const vanLog = (await screen.findByText("admin.limitPressureFeatures.vanLogEntries")).closest("tr");
    expect(vanLog).toHaveTextContent("10259");
    expect(screen.getByText("admin.limitPressureFeatures.packingLists").closest("tr")).toHaveTextContent("2186");
    expect(screen.getByText("admin.limitPressureMembers:40")).toBeInTheDocument();
  });

  it("offers to try again when the report cannot be loaded", async () => {
    getLimitPressure.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(report);

    render(<InternalLimits />);
    fireEvent.click(await screen.findByText("retry"));

    expect(await screen.findByText("admin.limitPressureFeatures.vanLogEntries")).toBeInTheDocument();
  });
});
