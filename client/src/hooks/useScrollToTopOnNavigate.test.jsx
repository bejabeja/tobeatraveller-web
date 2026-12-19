import { render, renderHook } from "@testing-library/react";
import { useEffect } from "react";

let mockLocation = { pathname: "/explore" };
let mockNavigationType = "PUSH";

jest.mock("react-router-dom", () => ({
  useLocation: () => mockLocation,
  useNavigationType: () => mockNavigationType,
}));

import { useScrollToTopOnNavigate } from "./useScrollToTopOnNavigate";

// Regression: a new page opened as far down as the last one was, its start under the top bar.
describe("the window when the page changes", () => {
  beforeEach(() => {
    window.scrollTo = jest.fn();
    mockLocation = { pathname: "/explore" };
    mockNavigationType = "PUSH";
  });

  it("goes back to the top when another page is opened", () => {
    const { rerender } = renderHook(() => useScrollToTopOnNavigate());
    window.scrollTo.mockClear();

    mockLocation = { pathname: "/community" };
    rerender();

    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("is left where the browser puts it when going back, so the person returns to where they were", () => {
    const { rerender } = renderHook(() => useScrollToTopOnNavigate());
    window.scrollTo.mockClear();

    mockNavigationType = "POP";
    mockLocation = { pathname: "/community" };
    rerender();

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("stays put when only the filters in the address change", () => {
    const { rerender } = renderHook(() => useScrollToTopOnNavigate());
    window.scrollTo.mockClear();

    mockNavigationType = "REPLACE";
    mockLocation = { pathname: "/explore", search: "?country=PT" };
    rerender();

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("lets the new page scroll to a part of itself, as it does after this and not before", () => {
    const PLANS_TOP = 900;
    const PageScrollingToItsPlans = () => {
      useEffect(() => { window.scrollTo(0, PLANS_TOP); }, []);
      return null;
    };
    const App = ({ children }) => {
      useScrollToTopOnNavigate();
      return children;
    };
    const { rerender } = render(<App />);
    window.scrollTo.mockClear();

    mockLocation = { pathname: "/subscription", hash: "#subscription-plans" };
    rerender(<App><PageScrollingToItsPlans /></App>);

    expect(window.scrollTo).toHaveBeenLastCalledWith(0, PLANS_TOP);
  });
});
