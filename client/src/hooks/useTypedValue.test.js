import { act, renderHook } from "@testing-library/react";
import { useTypedValue } from "./useTypedValue";

const PAUSE_MS = 300;
const onPause = jest.fn();
const renderTyped = (value = "") => renderHook((props) => useTypedValue(props.value, onPause), { initialProps: { value } });
const type = (result, text) => act(() => result.current[1](text));
const pause = () => act(() => jest.advanceTimersByTime(PAUSE_MS));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

it("tells what was typed once the typing pauses", () => {
  const { result } = renderTyped();

  type(result, "ab");
  expect(onPause).not.toHaveBeenCalled();
  pause();

  expect(onPause).toHaveBeenCalledWith("ab");
});

// Regression: the text already told came back late, over the letters typed meanwhile.
it("keeps what is typed while the text already told comes back", () => {
  const { result, rerender } = renderTyped();
  type(result, "ab");
  pause();
  type(result, "abc");

  rerender({ value: "ab" });
  expect(result.current[0]).toBe("abc");
  pause();

  expect(onPause).toHaveBeenLastCalledWith("abc");
});

it("takes a value changed elsewhere, also one that was typed before", () => {
  const { result, rerender } = renderTyped();
  type(result, "ab");
  pause();
  rerender({ value: "ab" });

  rerender({ value: "" });
  expect(result.current[0]).toBe("");
  rerender({ value: "ab" });

  expect(result.current[0]).toBe("ab");
});
