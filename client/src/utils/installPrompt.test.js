import {
  getInstallPromptState, isAndroidDevice, isAppleMobileDevice, listenForInstallPrompt, showInstallPrompt,
} from "./installPrompt";

const installNotice = (outcome) => {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  event.prompt = jest.fn(() => Promise.resolve());
  event.userChoice = Promise.resolve({ outcome });
  return event;
};

describe("the browser's install notice", () => {
  const target = new EventTarget();
  listenForInstallPrompt(target);

  it("is kept instead of shown on its own, and shown when asked", async () => {
    const notice = installNotice("accepted");
    target.dispatchEvent(notice);

    expect(notice.defaultPrevented).toBe(true);
    expect(getInstallPromptState().canPrompt).toBe(true);
    await expect(showInstallPrompt()).resolves.toBe(true);
    expect(notice.prompt).toHaveBeenCalled();
  });

  it("can be shown only once: after that there is nothing to show until the browser offers again", async () => {
    target.dispatchEvent(installNotice("dismissed"));

    await expect(showInstallPrompt()).resolves.toBe(false);
    expect(getInstallPromptState().canPrompt).toBe(false);
    await expect(showInstallPrompt()).resolves.toBe(false);
  });

  it("is no longer offered once the app is installed", () => {
    target.dispatchEvent(installNotice("accepted"));
    target.dispatchEvent(new Event("appinstalled"));

    expect(getInstallPromptState()).toEqual({ canPrompt: false, installed: true });
  });
});

describe("which devices are offered installing", () => {
  const device = (userAgent, platform = "", maxTouchPoints = 0) => ({ userAgent, platform, maxTouchPoints });

  it("knows an iPhone, and an iPad that says it is a Mac", () => {
    expect(isAppleMobileDevice(device("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"))).toBe(true);
    expect(isAppleMobileDevice(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5))).toBe(true);
    expect(isAppleMobileDevice(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0))).toBe(false);
  });

  it("knows Android, and that a computer is not", () => {
    expect(isAndroidDevice(device("Mozilla/5.0 (Linux; Android 15; Pixel 9)"))).toBe(true);
    expect(isAndroidDevice(device("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32"))).toBe(false);
  });
});
