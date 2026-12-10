export const selectBillingEnabled = (state) => state.appConfig.billingEnabled;
export const selectAppConfigLoaded = (state) => state.appConfig.loaded;
export const selectAppConfigFailed = (state) => state.appConfig.failed;

// What the API said, not a guess after a failure: for the places where a wrong "no limits" is worse than waiting.
export const selectBillingConfirmedOff = (state) => {
    const { loaded, failed, billingEnabled } = state.appConfig;
    return loaded && !failed && !billingEnabled;
};
