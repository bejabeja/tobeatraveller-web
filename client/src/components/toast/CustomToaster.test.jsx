import { render } from "@testing-library/react";
import { Toaster } from "react-hot-toast";
import CustomToaster from "./CustomToaster";

jest.mock("react-hot-toast", () => ({ Toaster: jest.fn(() => null) }));

const toasterProps = () => Toaster.mock.calls.at(-1)[0];

describe("CustomToaster", () => {
  afterEach(() => {
    Toaster.mockClear();
  });

  // Regression: at the bottom right the error covered the button to save the diary entry
  // or to create the trip, which sit at the bottom of the page.
  it("shows the messages at the top, away from the buttons at the bottom of the page", () => {
    render(<CustomToaster />);

    expect(toasterProps().position).toBe("top-center");
  });

  it("keeps the messages below the bar at the top of the window", () => {
    render(<CustomToaster />);

    expect(toasterProps().containerStyle.top).toContain("var(--app-bar-height)");
  });

  // Regression: errors came in three looks; the dark one with an emoji did not look like the
  // red ones under the fields.
  it("marks an error in the red of the errors under a field, without an emoji", () => {
    render(<CustomToaster />);

    const { error } = toasterProps().toastOptions;
    expect(error.style.borderLeft).toContain("var(--error-color)");
    expect(error.iconTheme.primary).toBe("var(--error-color)");
    expect(error.icon).toBeUndefined();
  });

  // Regression: red text on a pink background was hard to read.
  it("writes every message in the dark text colour, whatever its kind", () => {
    render(<CustomToaster />);

    const { style, success, error } = toasterProps().toastOptions;
    expect([style.color, success.style.color, error.style.color]).toEqual(Array(3).fill("var(--toast-text)"));
  });
});
