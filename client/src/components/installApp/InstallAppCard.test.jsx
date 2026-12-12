import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../hooks/useInstallApp", () => ({ useInstallApp: jest.fn() }));

import { useInstallApp } from "../../hooks/useInstallApp";
import InstallAppCard, { INSTALL_CARD_DISMISSED_KEY } from "./InstallAppCard";

const install = jest.fn();
const offers = (canInstall) => useInstallApp.mockReturnValue({ canInstall, install, installSteps: null, closeInstallSteps: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

it("offers to install it where this browser can", () => {
  offers(true);
  render(<InstallAppCard />);

  fireEvent.click(screen.getByRole("button", { name: "installApp.title" }));

  expect(install).toHaveBeenCalled();
});

it("stays hidden on this device once turned down", () => {
  offers(true);
  const { unmount } = render(<InstallAppCard />);

  fireEvent.click(screen.getByRole("button", { name: "installApp.dismiss" }));
  unmount();
  render(<InstallAppCard />);

  expect(screen.queryByRole("button", { name: "installApp.title" })).not.toBeInTheDocument();
  expect(localStorage.getItem(INSTALL_CARD_DISMISSED_KEY)).toBe("1");
});

it("shows nothing where it cannot be installed", () => {
  offers(false);

  render(<InstallAppCard />);

  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
});
