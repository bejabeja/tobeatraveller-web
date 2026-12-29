import { formatDaysFromNow } from "./daysFromNow";

it.each([
  [0, "hoy"],
  [1, "mañana"],
  [12, "dentro de 12 días"],
  [15, "dentro de 2 semanas"],
  [90, "dentro de 3 meses"],
  [-3, "hace 3 días"],
])("says %i days away as people do", (days, text) => {
  expect(formatDaysFromNow(days, "es")).toBe(text);
});
