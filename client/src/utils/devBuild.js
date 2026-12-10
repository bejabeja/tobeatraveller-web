// On its own so the pages that read it can be tested: Jest cannot parse import.meta.
export const IS_DEV_BUILD = import.meta.env.DEV;
