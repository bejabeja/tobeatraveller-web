import { act, render, screen } from "@testing-library/react";
import { useNearViewport } from "./useNearViewport";

const Probe = () => {
  const [ref, isNear] = useNearViewport();
  return <div ref={ref}>{isNear ? "near" : "far"}</div>;
};

describe("useNearViewport", () => {
  let observers;

  beforeEach(() => {
    observers = [];
    window.IntersectionObserver = class {
      constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.disconnect = jest.fn();
        observers.push(this);
      }
      observe() {}
    };
  });
  afterEach(() => { delete window.IntersectionObserver; });

  // Regression: the home page downloaded the whole map, far below the first screen, on opening.
  it("waits until the element is about a screen away before saying it is near", () => {
    render(<Probe />);

    expect(screen.getByText("far")).toBeInTheDocument();
    expect(observers[0].options.rootMargin).toMatch(/px/);

    act(() => observers[0].callback([{ isIntersecting: true }]));

    expect(screen.getByText("near")).toBeInTheDocument();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it("watches an element that appears after the first render", () => {
    const Later = ({ shown }) => {
      const [ref, isNear] = useNearViewport();
      return shown ? <div ref={ref}>{isNear ? "near" : "far"}</div> : null;
    };
    const { rerender } = render(<Later shown={false} />);

    rerender(<Later shown />);
    act(() => observers[0].callback([{ isIntersecting: true }]));

    expect(screen.getByText("near")).toBeInTheDocument();
  });

  it("says it is near at once in a browser that cannot tell", () => {
    delete window.IntersectionObserver;

    render(<Probe />);

    expect(screen.getByText("near")).toBeInTheDocument();
  });
});
