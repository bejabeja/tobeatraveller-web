const CAMPAIGN_URL_PARAMS = { source: "utm_source", medium: "utm_medium", campaign: "utm_campaign" };

// Only in memory, never in the browser's storage: a person who reloads before signing up is simply
// not attributed, in exchange for putting nothing on their device that would need their consent.
let rememberedCampaign;

export const rememberCampaignFrom = (search) => {
  const params = new URLSearchParams(search);
  const found = {};
  for (const [part, param] of Object.entries(CAMPAIGN_URL_PARAMS)) {
    const value = params.get(param)?.trim();
    if (value) found[part] = value;
  }
  if (Object.keys(found).length > 0) rememberedCampaign = found;
};

export const getRememberedCampaign = () => rememberedCampaign;
