import { act, render, screen } from "@testing-library/react";
import PreparingRoute from "./PreparingRoute";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const ONE_STEP_MS = 6000;
const doneSteps = () => screen.getAllByRole("listitem").filter((step) => step.querySelector("svg")).map((step) => step.textContent);
const wait = (ms) => act(() => { jest.advanceTimersByTime(ms); });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("ticks what is being done one step after another", () => {
  render(<PreparingRoute destinationName="Asturias" onCancel={jest.fn()} />);
  expect(doneSteps()).toEqual([]);

  wait(ONE_STEP_MS);

  expect(doneSteps()).toEqual(["planTrip.preparingPlaces"]);
});

it("leaves the last step in progress however long the route takes", () => {
  render(<PreparingRoute destinationName="Asturias" onCancel={jest.fn()} />);

  for (let step = 0; step < 10; step++) wait(ONE_STEP_MS);

  expect(doneSteps()).toEqual(["planTrip.preparingPlaces", "planTrip.preparingDays"]);
  expect(screen.getByText("planTrip.preparingNights")).toHaveAttribute("aria-current", "step");
});
