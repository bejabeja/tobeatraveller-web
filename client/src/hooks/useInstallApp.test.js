import { act, renderHook } from "@testing-library/react";

jest.mock("../utils/installPrompt", () => ({
  getInstallPromptState: jest.fn(),
  browserCanOfferInstall: jest.fn(),
  subscribeInstallPrompt: () => () => {},
  showInstallPrompt: jest.fn(),
  isOpenedAsInstalledApp: jest.fn(),
  isAppleMobileDevice: jest.fn(),
  isAndroidDevice: jest.fn(),
}));

import {
  browserCanOfferInstall, getInstallPromptState, isAndroidDevice, isAppleMobileDevice, isOpenedAsInstalledApp, showInstallPrompt,
} from "../utils/installPrompt";
import { INSTALL_MODES, useInstallApp } from "./useInstallApp";

const onDevice = ({ canPrompt = false, installed = false, standalone = false, apple = false, android = false, offersInstall = false } = {}) => {
  getInstallPromptState.mockReturnValue({ canPrompt, installed });
  browserCanOfferInstall.mockReturnValue(offersInstall);
  isOpenedAsInstalledApp.mockReturnValue(standalone);
  isAppleMobileDevice.mockReturnValue(apple);
  isAndroidDevice.mockReturnValue(android);
};

beforeEach(() => jest.clearAllMocks());

it("installs with the browser's own notice on a computer that offers it", async () => {
  onDevice({ canPrompt: true, offersInstall: true });
  const { result } = renderHook(() => useInstallApp());

  await act(() => result.current.install());

  expect(result.current.canInstall).toBe(true);
  expect(showInstallPrompt).toHaveBeenCalled();
  expect(result.current.installSteps).toBeNull();
});

it.each([
  [{ apple: true }, "apple"],
  [{ android: true }, "android"],
])("shows the steps from the browser's menu where there is no notice (%o)", async (device, steps) => {
  onDevice(device);
  const { result } = renderHook(() => useInstallApp());

  await act(() => result.current.install());

  expect(result.current.installSteps).toBe(steps);
  expect(showInstallPrompt).not.toHaveBeenCalled();
});

it("says it cannot be installed on a computer whose browser does not offer it", () => {
  onDevice();

  const { result } = renderHook(() => useInstallApp());

  expect(result.current.canInstall).toBe(false);
  expect(result.current.mode).toBe(INSTALL_MODES.UNAVAILABLE);
});

it("does not offer it again where it is already open as the installed app", () => {
  onDevice({ standalone: true, android: true });

  const { result } = renderHook(() => useInstallApp());

  expect(result.current.canInstall).toBe(false);
  expect(result.current.mode).toBe(INSTALL_MODES.INSTALLED);
});

// Regression: Chrome on Android does not announce it where it is already installed, and the
// steps to add it by hand were offered again.
it("does not offer it again where a browser that announces it has not", () => {
  onDevice({ android: true, offersInstall: true });

  const { result } = renderHook(() => useInstallApp());

  expect(result.current.canInstall).toBe(false);
  expect(result.current.mode).toBe(INSTALL_MODES.NOT_OFFERED);
});
