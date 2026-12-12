import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => `${key}:${vars?.count}` }) }));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../services/vehicle", () => ({ getVehicle: jest.fn() }));

import { getVehicle } from "../../services/vehicle";
import MaintenanceDueNotice from "./MaintenanceDueNotice";

beforeEach(() => localStorage.clear());

it("says how many things on the van are near or past due, and leads to it", async () => {
  getVehicle.mockResolvedValue({ reminders: [{ status: "overdue" }, { status: "soon" }, { status: "ok" }] });

  render(<MemoryRouter><MaintenanceDueNotice /></MemoryRouter>);

  expect(await screen.findByRole("link", { name: /vehicle.dueSummary:2/ })).toHaveAttribute("href", "/vehicle");
});

it("says nothing when the van is up to date", async () => {
  getVehicle.mockResolvedValue({ reminders: [{ status: "ok" }] });

  const { container } = render(<MemoryRouter><MaintenanceDueNotice /></MemoryRouter>);

  await screen.findByText((_, node) => node === container);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
