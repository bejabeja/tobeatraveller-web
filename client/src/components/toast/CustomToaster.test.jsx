import { render } from "@testing-library/react";
import { Toaster } from "react-hot-toast";
import CustomToaster from "./CustomToaster";

jest.mock("react-hot-toast", () => ({ Toaster: jest.fn(() => null) }));

const onAScreen = (narrow) => {
  window.matchMedia = jest.fn(() => ({ matches: narrow, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
};

const toasterPosition = () => Toaster.mock.calls.at(-1)[0].position;

describe("CustomToaster", () => {
  afterEach(() => {
    delete window.matchMedia;
    Toaster.mockClear();
  });

  // Regression: on a phone the error of "Create trip" covered the button to try again.
  it("shows the messages at the top on a phone, away from the buttons at the bottom of the page", () => {
    onAScreen(true);

    render(<CustomToaster />);

    expect(toasterPosition()).toBe("top-center");
  });

  it("keeps them in the bottom corner on a wider screen", () => {
    onAScreen(false);

    render(<CustomToaster />);

    expect(toasterPosition()).toBe("bottom-right");
  });

  // Safari before 14 only has the older addListener, and calling addEventListener broke the whole page.
  it("follows the screen size on an older Safari too", () => {
    const addListener = jest.fn();
    window.matchMedia = jest.fn(() => ({ matches: true, addListener, removeListener: jest.fn() }));

    render(<CustomToaster />);

    expect(toasterPosition()).toBe("top-center");
    expect(addListener).toHaveBeenCalled();
  });
});
