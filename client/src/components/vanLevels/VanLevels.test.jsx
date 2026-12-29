import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars && typeof vars === "object" ? `${key}:${Object.values(vars).join("/")}` : key),
    i18n: { language: "es" },
  }),
}));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../services/vanLevels", () => ({ getVanLevels: jest.fn(), updateVanLevels: jest.fn() }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn() } }));

import toast from "react-hot-toast";
import { getVanLevels, updateVanLevels } from "../../services/vanLevels";
import { cacheGet, cacheSet, vanLevelsCacheKey } from "../../utils/offlineCache";
import VanLevels from "./VanLevels";

const UNKNOWN = { water: null, gas: null, battery: null, updatedAt: null };
const networkError = () => Object.assign(new Error("Failed to fetch"), { isNetworkError: true });
const waterStep = (step) => screen.getByRole("button", { name: `vanLevels.setTo:vanLevels.water/vanLevels.step${step}` });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

it("says a level nobody gave yet is not set, instead of empty", async () => {
  getVanLevels.mockResolvedValue(UNKNOWN);

  render(<VanLevels />);

  expect(await screen.findAllByText("vanLevels.unknown")).toHaveLength(3);
});

it("saves only the level that was tapped, and shows it", async () => {
  getVanLevels.mockResolvedValue(UNKNOWN);
  updateVanLevels.mockResolvedValue({ ...UNKNOWN, water: 75, updatedAt: "2026-12-12T08:00:00Z" });
  render(<VanLevels />);
  await screen.findAllByText("vanLevels.unknown");

  await act(async () => fireEvent.click(waterStep(75)));

  expect(updateVanLevels).toHaveBeenCalledWith({ water: 75 });
  expect(screen.getByText("vanLevels.step75")).toBeInTheDocument();
  expect(waterStep(75)).toHaveAttribute("aria-pressed", "true");
});

it("puts the level back and says why when it cannot be saved without a connection", async () => {
  getVanLevels.mockResolvedValue({ ...UNKNOWN, water: 50 });
  updateVanLevels.mockRejectedValue(networkError());
  render(<VanLevels />);
  await screen.findByText("vanLevels.step50");

  await act(async () => fireEvent.click(waterStep(100)));

  expect(screen.getByText("vanLevels.step50")).toBeInTheDocument();
  expect(toast.error).toHaveBeenCalledWith("vanLevels.needsConnection");
});

it("shows the levels of the last visit when there is no connection", async () => {
  cacheSet(vanLevelsCacheKey("user-1"), { ...UNKNOWN, battery: 25 });
  getVanLevels.mockRejectedValue(networkError());

  render(<VanLevels />);

  expect(await screen.findByText("vanLevels.step25")).toBeInTheDocument();
});

// Regression: the answer to the first tap did not have the second level yet, and took it off.
it("keeps every level when several are tapped in a row", async () => {
  getVanLevels.mockResolvedValue(UNKNOWN);
  let answerWater;
  updateVanLevels
    .mockReturnValueOnce(new Promise((resolve) => { answerWater = resolve; }))
    .mockResolvedValueOnce({ ...UNKNOWN, gas: 50 });
  render(<VanLevels />);
  await screen.findAllByText("vanLevels.unknown");
  fireEvent.click(waterStep(75));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "vanLevels.setTo:vanLevels.gas/vanLevels.step50" })));

  await act(async () => answerWater({ ...UNKNOWN, water: 75 }));

  expect(screen.getByText("vanLevels.step75")).toBeInTheDocument();
  expect(screen.getByText("vanLevels.step50")).toBeInTheDocument();
  expect(cacheGet(vanLevelsCacheKey("user-1"))).toMatchObject({ water: 75, gas: 50 });
});

// Regression: empty was painted as one more step, so half filled 3 bars of 5.
it("fills two of the four bars when it is half full", async () => {
  getVanLevels.mockResolvedValue({ ...UNKNOWN, water: 50 });
  const { container } = render(<VanLevels />);
  await screen.findByText("vanLevels.step50");

  expect(container.querySelectorAll(".van-levels__step--filled")).toHaveLength(2);
  expect(waterStep(0)).toHaveAttribute("aria-pressed", "false");
});

// Regression: a level set by mistake could be changed, but not taken off.
it("takes off a level that was set", async () => {
  getVanLevels.mockResolvedValue({ ...UNKNOWN, water: 50 });
  updateVanLevels.mockResolvedValue(UNKNOWN);
  render(<VanLevels />);
  await screen.findByText("vanLevels.step50");

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "vanLevels.clear:vanLevels.water" })));

  expect(updateVanLevels).toHaveBeenCalledWith({ water: null });
  expect(screen.getAllByText("vanLevels.unknown")).toHaveLength(3);
  expect(screen.queryByRole("button", { name: "vanLevels.clear:vanLevels.water" })).not.toBeInTheDocument();
});
