import { act, render, renderHook, screen, fireEvent } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { custom: jest.fn(), dismiss: jest.fn(), error: jest.fn() } }));

import toast from "react-hot-toast";
import { putBack, UNDO_DELETE_WINDOW_MS, useUndoableDelete } from "./useUndoableDelete";

const undoFromToast = () => {
  render(toast.custom.mock.calls.at(-1)[0]);
  fireEvent.click(screen.getByRole("button", { name: "common.undo" }));
};

const scheduleWith = (result, overrides = {}) => {
  const callbacks = {
    deleteOnServer: jest.fn(() => Promise.resolve()),
    restore: jest.fn(),
    onDeleted: jest.fn(),
    ...overrides,
  };
  act(() => result.current.scheduleDelete({ id: "e1", message: "deleted", errorMessage: "deleteError", ...callbacks }));
  return callbacks;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

describe("useUndoableDelete", () => {
  it("deletes on the server only once the chance to undo is over", async () => {
    const { result } = renderHook(() => useUndoableDelete());
    const { deleteOnServer, onDeleted } = scheduleWith(result);

    act(() => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS - 1); });
    expect(deleteOnServer).not.toHaveBeenCalled();
    expect(result.current.isPendingDelete("e1")).toBe(true);

    await act(async () => { jest.advanceTimersByTime(1); });
    expect(deleteOnServer).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalled();
    expect(result.current.isPendingDelete("e1")).toBe(false);
  });

  it("brings it back and never deletes it when undone", () => {
    const { result } = renderHook(() => useUndoableDelete());
    const { deleteOnServer, restore } = scheduleWith(result);

    undoFromToast();
    act(() => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS); });

    expect(restore).toHaveBeenCalledTimes(1);
    expect(deleteOnServer).not.toHaveBeenCalled();
    expect(result.current.isPendingDelete("e1")).toBe(false);
  });

  it("brings it back and says why when the server could not delete it", async () => {
    const { result } = renderHook(() => useUndoableDelete());
    const { restore, onDeleted } = scheduleWith(result, { deleteOnServer: jest.fn(() => Promise.reject(new Error("offline"))) });

    await act(async () => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS); });

    expect(restore).toHaveBeenCalledTimes(1);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("deleteError");
  });

  // A hovered toast outlives its duration: its undo must not stay on screen once deleting.
  it("takes the undo away once it starts deleting on the server", () => {
    const { result } = renderHook(() => useUndoableDelete());
    const { restore } = scheduleWith(result, { deleteOnServer: jest.fn(() => new Promise(() => {})) });

    act(() => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS); });
    undoFromToast();

    expect(toast.dismiss).toHaveBeenCalledWith("delete-e1");
    expect(restore).not.toHaveBeenCalled();
  });

  // A reload while the server is deleting it would otherwise show it again for good.
  it("keeps it pending until the server has deleted it", async () => {
    let finishDelete;
    const { result } = renderHook(() => useUndoableDelete());
    scheduleWith(result, { deleteOnServer: jest.fn(() => new Promise((resolve) => { finishDelete = resolve; })) });

    act(() => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS); });
    expect(result.current.isPendingDelete("e1")).toBe(true);

    await act(async () => { finishDelete(); });
    expect(result.current.isPendingDelete("e1")).toBe(false);
  });

  it("takes its toast away when the page is left", () => {
    const { result, unmount } = renderHook(() => useUndoableDelete());
    scheduleWith(result);

    unmount();

    expect(toast.dismiss).toHaveBeenCalledWith("delete-e1");
  });

  // Otherwise what was deleted would come back on the next visit.
  it("deletes at once what is still waiting when the page is left", () => {
    const { result, unmount } = renderHook(() => useUndoableDelete());
    const { deleteOnServer } = scheduleWith(result);

    unmount();

    expect(deleteOnServer).toHaveBeenCalledTimes(1);
  });
});

describe("useUndoableDelete: what the server still counts", () => {
  // Regression: the diary total counted entries hidden while they could be undone.
  it("counts what waits to be deleted, not what is already being deleted", async () => {
    const { result } = renderHook(() => useUndoableDelete());
    scheduleWith(result, { deleteOnServer: jest.fn(() => new Promise(() => {})) });

    expect(result.current.notYetDeletedCount()).toBe(1);
    await act(async () => { jest.advanceTimersByTime(UNDO_DELETE_WINDOW_MS); });

    expect(result.current.notYetDeletedCount()).toBe(0);
    expect(result.current.isPendingDelete("e1")).toBe(true);
  });
});

describe("putBack", () => {
  it("puts an item back where it was", () => {
    expect(putBack(["a", "c"], "b", 1)).toEqual(["a", "b", "c"]);
  });
});
