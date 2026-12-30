// The drawing of each kind of thing (MaterialCommunityIcons), the same ones as on the web
// (client/src/assets/icons.js).
const EXPENSE_ICONS = {
  gas_bottle: 'gas-cylinder', water_fresh: 'water-outline', water_grey: 'shower', water_black: 'toilet',
  trash: 'trash-can-outline', fuel: 'gas-station-outline', groceries: 'cart-outline', laundry: 'washing-machine',
  parking: 'parking', tolls: 'cash-multiple', overnight_stay: 'weather-night', maintenance: 'wrench-outline',
  eating_out: 'silverware-fork-knife', transport: 'train', activities: 'ticket-outline', shopping: 'shopping-outline',
};

export const expenseIcon = (category) => EXPENSE_ICONS[category] ?? 'map-marker-outline';

const SUPPLY_ICONS = {
  food: 'food-apple-outline', water: 'water-outline', gas: 'fire', hygiene: 'toothbrush', health: 'medical-bag',
  cleaning: 'broom', home: 'home-outline', vehicle: 'van-utility', leisure: 'tent',
};

export const supplyIcon = (category) => SUPPLY_ICONS[category] ?? 'package-variant';

export const MAINTENANCE_ICONS = {
  oil: 'oil', itv: 'clipboard-check-outline', insurance: 'shield-check-outline', tyres: 'tire',
  service: 'wrench-outline', timing_belt: 'cog-outline', gas: 'fire', other: 'note-text-outline',
};

export const FEATURE_ICONS = {
  aiItineraries: 'creation', vanLog: 'book-open-outline', supplies: 'cart-outline',
  packingChecklist: 'format-list-checks', lifeDiary: 'notebook-outline',
};

export const PACKING_TEMPLATE_ICONS = {
  empty: 'file-plus-outline', departure: 'clipboard-check-outline', weekend: 'tent', longTrip: 'map-outline', winter: 'snowflake',
};
