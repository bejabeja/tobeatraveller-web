import { inject, pageview } from "@vercel/analytics";
import { SOCIAL_ROUTES_PATH } from "./socialRoutesPath";

const ID_IN_PATH = /\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(?=\/|$)/gi;
const USERNAME_IN_PATH = /^\/@[^/]+/;
const CAMPAIGN_PARAM = /^utm_(source|medium|campaign)$/;
const SOCIAL_NETWORKS = ["instagram", "tiktok"];

// Their apps often do not say where a visit comes from, and Vercel only tells campaigns apart on
// its paid plans: each network is counted as a page of its own.
const withSocialNetwork = (pathname, source) => {
  const network = source?.trim().toLowerCase();
  return pathname === SOCIAL_ROUTES_PATH && SOCIAL_NETWORKS.includes(network) ? `${pathname}/${network}` : pathname;
};

// Vercel only counts events on its paid plans: a step is counted as a visit to a page of its own.
const ACCOUNT_CREATED_PATH = "/steps/account-created";
const COPIED_TRIP_SAVED_PATH = "/steps/copied-trip-saved";
const CHECKLIST_SAVED_PATH = "/steps/checklist-saved";
const CALCULATOR_SAVED_PATH = "/steps/calculator-saved";
const OFFICIAL_ROUTE_PATH = "/official-route";

// Told the path of a page, its script would count every later page as that one: it is told of a
// visit without it, and the path is put here, in the order they are counted.
const stepsToCount = [];
const countStep = (path) => {
  stepsToCount.push(path);
  pageview({});
};

export const countAccountCreated = () => countStep(ACCOUNT_CREATED_PATH);
export const countCopiedTripSaved = () => countStep(COPIED_TRIP_SAVED_PATH);
export const countChecklistSaved = () => countStep(CHECKLIST_SAVED_PATH);
export const countCalculatorSaved = () => countStep(CALCULATOR_SAVED_PATH);

// By its title, to read it in the list. Only our own routes: which trip of a person is visited stays out.
export const countOfficialRoute = (title) => {
  const name = title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  countStep(`${OFFICIAL_ROUTE_PATH}/${name}`);
};

// Which kind of page it is and the campaign that led to it: never whose it is, what they search
// for or the token of a link sent by email.
export const withoutPersonalAddress = (event) => {
  const url = new URL(event.url);
  const step = stepsToCount.shift();
  if (step) return { ...event, url: url.origin + step };
  const pathname = url.pathname.replace(ID_IN_PATH, "/:id").replace(USERNAME_IN_PATH, "/@:username");
  url.pathname = withSocialNetwork(pathname, url.searchParams.get("utm_source"));
  [...url.searchParams.keys()].filter((name) => !CAMPAIGN_PARAM.test(name)).forEach((name) => url.searchParams.delete(name));
  url.hash = "";
  return { ...event, url: url.href };
};

// Counts everybody, whatever they answer to the cookie notice: it uses no cookies and keeps
// nothing on the device.
export const countVisits = () => inject({ mode: "production", beforeSend: withoutPersonalAddress });
