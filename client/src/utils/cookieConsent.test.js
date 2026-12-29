import { getCookieConsent, storeCookieConsent } from "./cookieConsent";

describe("the answer to the cookie notice", () => {
  beforeEach(() => localStorage.clear());

  it("is unknown until they answer", () => {
    expect(getCookieConsent()).toBeNull();
  });

  it.each([
    [{ analytics: true, recording: true }],
    [{ analytics: true, recording: false }],
    [{ analytics: false, recording: false }],
  ])("is remembered as given: %j", (consent) => {
    storeCookieConsent(consent);

    expect(getCookieConsent()).toEqual(consent);
  });

  it("never allows the recording without the analytics", () => {
    storeCookieConsent({ analytics: false, recording: true });

    expect(getCookieConsent()).toEqual({ analytics: false, recording: false });
  });
});
