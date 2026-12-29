import { inject } from "@vercel/analytics";

const ID_IN_PATH = /\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(?=\/|$)/gi;
const USERNAME_IN_PATH = /^\/@[^/]+/;
const CAMPAIGN_PARAM = /^utm_(source|medium|campaign)$/;

// Which kind of page it is and the campaign that led to it: never whose it is, what they search
// for or the token of a link sent by email.
export const withoutPersonalAddress = (event) => {
  const url = new URL(event.url);
  url.pathname = url.pathname.replace(ID_IN_PATH, "/:id").replace(USERNAME_IN_PATH, "/@:username");
  [...url.searchParams.keys()].filter((name) => !CAMPAIGN_PARAM.test(name)).forEach((name) => url.searchParams.delete(name));
  url.hash = "";
  return { ...event, url: url.href };
};

// Counts everybody, whatever they answer to the cookie notice: it uses no cookies and keeps
// nothing on the device.
export const countVisits = () => inject({ mode: "production", beforeSend: withoutPersonalAddress });
