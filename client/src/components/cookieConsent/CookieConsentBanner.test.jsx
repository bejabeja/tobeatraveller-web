import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../utils/analytics", () => ({
  saveCookieConsent: jest.fn(),
  REOPEN_COOKIE_PREFERENCES_EVENT: "reopen",
}));
jest.mock("../../utils/cookieConsent", () => ({ getCookieConsent: jest.fn() }));

import { saveCookieConsent } from "../../utils/analytics";
import { getCookieConsent } from "../../utils/cookieConsent";
import CookieConsentBanner from "./CookieConsentBanner";

const renderNotice = () => render(<MemoryRouter><CookieConsentBanner /></MemoryRouter>);
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const tick = (name) => fireEvent.click(screen.getByRole("checkbox", { name }));

describe("CookieConsentBanner", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getCookieConsent.mockReturnValue(null);
  });

  it.each([
    ["cookieConsent.yes", { analytics: true, recording: true }],
    ["cookieConsent.no", { analytics: false, recording: false }],
  ])("saves the answer in one tap and goes away with %s", (button, consent) => {
    renderNotice();

    click(button);

    expect(saveCookieConsent).toHaveBeenCalledWith(consent);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is not shown again to whoever has answered", () => {
    getCookieConsent.mockReturnValue({ analytics: false, recording: false });
    renderNotice();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // The law asks for it: a box ticked beforehand is not a yes.
  it("ticks nothing beforehand but what the site cannot do without", () => {
    renderNotice();
    click("cookieConsent.choose");

    expect(screen.getByRole("checkbox", { name: /necessary/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /analytics/ })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /recording/ })).not.toBeChecked();
  });

  it("accepts everything in one tap from the choices too", () => {
    renderNotice();
    click("cookieConsent.choose");

    click("cookieConsent.yes");

    expect(saveCookieConsent).toHaveBeenCalledWith({ analytics: true, recording: true });
  });

  it("allows the analytics without recording the screen", () => {
    renderNotice();
    click("cookieConsent.choose");

    tick(/analytics/);
    click("cookieConsent.saveChoice");

    expect(saveCookieConsent).toHaveBeenCalledWith({ analytics: true, recording: false });
  });

  it("does not leave the recording on without the analytics it needs", () => {
    renderNotice();
    click("cookieConsent.choose");

    tick(/recording/);
    expect(screen.getByRole("checkbox", { name: /analytics/ })).toBeChecked();
    tick(/analytics/);

    expect(screen.getByRole("checkbox", { name: /recording/ })).not.toBeChecked();
  });

  it("cannot be closed without an answer the first time", () => {
    renderNotice();
    click("cookieConsent.choose");

    expect(screen.queryByRole("button", { name: "common.close" })).not.toBeInTheDocument();
  });

  it("closes without touching the answer when it was only opened to look at it", () => {
    getCookieConsent.mockReturnValue({ analytics: true, recording: false });
    renderNotice();
    act(() => { window.dispatchEvent(new Event("reopen")); });

    click("common.close");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(saveCookieConsent).not.toHaveBeenCalled();
  });

  it("shows what was chosen when it is opened again from the settings", () => {
    getCookieConsent.mockReturnValue({ analytics: true, recording: false });
    renderNotice();

    act(() => { window.dispatchEvent(new Event("reopen")); });

    expect(screen.getByRole("checkbox", { name: /analytics/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /recording/ })).not.toBeChecked();
  });
});
