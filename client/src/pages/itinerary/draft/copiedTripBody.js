import { parseDecimalInput } from "@tobeatraveller/shared";
import { lastDayOf } from "../../../utils/lastDayOf";
import { newTripBody } from "../create/newTripBody";

// The draft as the API takes a trip. Without dates of its own it keeps the ones of the route, which
// is how the API knows it is still a copy, not a trip they have made.
export const copiedTripBody = ({ copied, ...values }, days) => {
  const startDate = values.startDate || copied.startDate;
  return {
    ...newTripBody({
      ...values,
      description: copied.description,
      startDate,
      endDate: startDate && lastDayOf(startDate, days.length),
      budget: parseDecimalInput(values.budget),
      numberOfTravellers: copied.numberOfPeople || 1,
      category: copied.category,
      isPublic: false,
      vehicleType: copied.vehicleType,
    }),
    // Only of a trip without dates, and those have a limit of days.
    ...(!startDate && { totalDays: days.length }),
    source: copied.source,
  };
};
