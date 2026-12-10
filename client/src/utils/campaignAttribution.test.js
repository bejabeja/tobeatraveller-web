let getRememberedCampaign;
let rememberCampaignFrom;

describe("campaign attribution", () => {
  // The campaign lives in the module itself, so each test starts from a fresh copy of it.
  beforeEach(() => {
    jest.resetModules();
    ({ getRememberedCampaign, rememberCampaignFrom } = require("./campaignAttribution"));
  });

  it("remembers the campaign of the address the person arrived through", () => {
    rememberCampaignFrom("?utm_source=instagram&utm_medium=paid_social&utm_campaign=launch&utm_content=reel1");

    expect(getRememberedCampaign()).toEqual({ source: "instagram", medium: "paid_social", campaign: "launch" });
  });

  it("remembers nothing from an address without campaign parameters", () => {
    rememberCampaignFrom("?ref=jane&page=2");

    expect(getRememberedCampaign()).toBeUndefined();
  });

  it("keeps the campaign when a later address has none, as when moving around the site", () => {
    rememberCampaignFrom("?utm_source=instagram");
    rememberCampaignFrom("");

    expect(getRememberedCampaign()).toEqual({ source: "instagram" });
  });

  it("does not put anything in the browser's storage", () => {
    rememberCampaignFrom("?utm_source=instagram");

    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
