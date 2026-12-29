jest.mock("@vercel/analytics", () => ({ inject: jest.fn() }));

import { withoutPersonalAddress } from "./visitCount";

const SITE = "https://www.tobeatraveller.com";
const ID = "3f2b8c1e-7a4d-4e6f-9b0a-1c2d3e4f5a6b";

describe("the address a visit is counted with", () => {
  it.each([
    ["whose profile it is", `/profile/${ID}/passport`, "/profile/:id/passport"],
    ["which trip it is", `/itinerary/${ID}`, "/itinerary/:id"],
    ["the username", "/@ana", "/@:username"],
    ["the token of an email link", "/reset-password?token=secret", "/reset-password"],
    ["what they search for", "/search?q=Lisboa#results", "/search"],
  ])("leaves out %s", (_, visited, counted) => {
    expect(withoutPersonalAddress({ type: "pageview", url: SITE + visited })).toEqual({ type: "pageview", url: SITE + counted });
  });

  it.each([
    ["Instagram", "/redes?utm_source=instagram", "/redes/instagram"],
    ["TikTok", "/redes?utm_source=TikTok", "/redes/tiktok"],
    ["any other place", "/redes?utm_source=otra", "/redes"],
    ["Instagram to another page", "/explore?utm_source=instagram", "/explore"],
  ])("tells apart the visits to the page of the social profiles from %s", (_, visited, counted) => {
    expect(new URL(withoutPersonalAddress({ type: "pageview", url: SITE + visited }).url).pathname).toBe(counted);
  });

  it("keeps the page and the campaign that brought them", () => {
    const url = `${SITE}/explore?utm_source=instagram&utm_campaign=van`;

    expect(withoutPersonalAddress({ type: "pageview", url }).url).toBe(url);
  });
});
