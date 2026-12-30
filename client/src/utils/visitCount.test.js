jest.mock("@vercel/analytics", () => ({ inject: jest.fn(), pageview: jest.fn() }));

import { pageview } from "@vercel/analytics";
import { countAccountCreated, countCopiedTripSaved, countOfficialRoute, withoutPersonalAddress } from "./visitCount";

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

describe("the steps counted as visits", () => {
  const pathCounted = () => new URL(withoutPersonalAddress({ type: "pageview", url: `${SITE}/itinerary/${ID}` }).url).pathname;

  it.each([
    ["a new account", () => countAccountCreated(), "/steps/account-created"],
    ["a copied route saved", () => countCopiedTripSaved(), "/steps/copied-trip-saved"],
    ["an official route, by its title", () => countOfficialRoute("5 días por Asturias: Gijón y Llanes"), "/official-route/5-dias-por-asturias-gijon-y-llanes"],
  ])("counts %s, and the next page as itself", (_, count, path) => {
    count();

    expect(pathCounted()).toBe(path);
    expect(pathCounted()).toBe("/itinerary/:id");
  });

  // Regression: given a path, Vercel's script counts every page after it as that one.
  it("does not give Vercel the path", () => {
    countAccountCreated();
    pathCounted();

    expect(pageview).toHaveBeenLastCalledWith({});
  });

  it("keeps them in order when they are said before its script has loaded", () => {
    countAccountCreated();
    countCopiedTripSaved();

    expect([pathCounted(), pathCounted(), pathCounted()]).toEqual(["/steps/account-created", "/steps/copied-trip-saved", "/itinerary/:id"]);
  });
});
