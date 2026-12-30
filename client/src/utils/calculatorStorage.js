// In this tab only: enough to find the numbers again after creating an account.
const STORAGE_KEY = "trip-calculator";

export const readCalculatorValues = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
};

export const saveCalculatorValues = (values) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(values));
  } catch {
    // Nothing to do: they are still on the screen.
  }
};
