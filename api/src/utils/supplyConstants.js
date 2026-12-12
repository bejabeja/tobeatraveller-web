export const SUPPLY_CATEGORIES = ['food', 'water', 'gas', 'hygiene', 'health', 'cleaning', 'home', 'vehicle', 'leisure', 'other'];

export const SUPPLY_UNITS = ['g', 'kg', 'ml', 'l', 'units', 'packs', 'cans', 'other'];

// Units that only make sense as whole numbers (matches shared/src/utils/constants/constants.js#supplyUnits' allowsDecimals).
export const SUPPLY_WHOLE_UNITS = ['units', 'packs', 'cans'];

// What taking an amount out of a list did: the row was used up and deleted, or only lowered.
export const STOCK_TAKE_RESULT = { EMPTIED: 'emptied', REDUCED: 'reduced' };
