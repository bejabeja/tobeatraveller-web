export const selectBillingEnabled = (state) => state.appConfig.billingEnabled;
// Null until the API says it, and while pushes to browsers are not set up.
export const selectWebPushPublicKey = (state) => state.appConfig.webPushPublicKey;
export const selectAppConfigLoaded = (state) => state.appConfig.loaded;
export const selectAppConfigFailed = (state) => state.appConfig.failed;

// What the API said, not a guess after a failure: for the places where a wrong "no limits" is worse than waiting.
export const selectBillingConfirmedOff = (state) => {
    const { loaded, failed, billingEnabled } = state.appConfig;
    return loaded && !failed && !billingEnabled;
};

// What the API said, kept across a later failure: for words that would wrongly speak of payments
// while the API has not answered yet (the menu says "Free beta" unless billing is known to be on).
export const selectBillingConfirmedOn = (state) => {
    const { loaded, billingEnabled } = state.appConfig;
    return loaded && billingEnabled;
};
