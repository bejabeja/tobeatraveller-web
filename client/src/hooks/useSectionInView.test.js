import { act, renderHook } from "@testing-library/react";
import { useSectionInView } from "./useSectionInView";

const IDS = ["day-1", "day-2", "day-3"];
const DAY_HEIGHT = 700;
let scrolled;

const scrollTo = (firstDayTop) => act(() => {
  IDS.forEach((id, index) => {
    document.getElementById(id).getBoundingClientRect = () => ({ top: firstDayTop + index * DAY_HEIGHT });
  });
  scrolled([]);
});

beforeEach(() => {
  document.body.innerHTML = IDS.map((id) => `<div id="${id}"></div>`).join("");
  window.innerHeight = 800;
  window.IntersectionObserver = class {
    constructor(callback) { scrolled = callback; }
    observe() {}
    disconnect() {}
  };
});

afterEach(() => { delete window.IntersectionObserver; });

it("says which section has reached the reading line", () => {
  const { result } = renderHook(() => useSectionInView(IDS));

  scrollTo(-DAY_HEIGHT);

  expect(result.current).toBe("day-2");
});

// Regression: back over the first day, the row still marked the last one that had been read.
it("goes back to the first section when none has reached the line", () => {
  const { result } = renderHook(() => useSectionInView(IDS));
  scrollTo(-2 * DAY_HEIGHT);
  expect(result.current).toBe("day-3");

  scrollTo(560);

  expect(result.current).toBe("day-1");
});
