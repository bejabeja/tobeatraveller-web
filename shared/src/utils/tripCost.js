const KILOMETRES_PER_CONSUMPTION = 100;

// What a van trip costs, in whole amounts: the total is the sum of the parts as they are shown.
// A day out without a night still has its meals.
export const tripCost = ({ kilometres, consumption, fuelPrice, nights, sleepPrice, foodPrice }) => {
    const wholeNights = Math.floor(nights ?? 0);
    const days = Math.max(1, wholeNights);
    const fuel = Math.round(((kilometres ?? 0) * (consumption ?? 0) * (fuelPrice ?? 0)) / KILOMETRES_PER_CONSUMPTION);
    const sleep = Math.round(wholeNights * (sleepPrice ?? 0));
    const food = Math.round(days * (foodPrice ?? 0));
    const total = fuel + sleep + food;
    return { fuel, sleep, food, total, perDay: Math.round(total / days) };
};
