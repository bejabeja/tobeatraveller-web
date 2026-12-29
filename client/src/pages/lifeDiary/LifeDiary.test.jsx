import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: "es" } }) }));
jest.mock("react-redux", () => ({ useDispatch: () => jest.fn(), useSelector: () => ({ id: "user-1" }) }));
jest.mock("../../offline/outbox", () => ({ runOrQueue: jest.fn(() => Promise.resolve({ queued: false })) }));
jest.mock("../../offline/useOutbox", () => ({
  useOutbox: () => ({ changes: [], pendingCount: 0, failedCount: 0, syncing: false }),
  useRefetchAfterSync: jest.fn(),
}));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn(), custom: jest.fn(), dismiss: jest.fn() } }));
jest.mock("../../services/lifeDiary", () => ({
  getLifeDiaryEntries: jest.fn(),
  getLifeDiaryUsage: jest.fn(() => Promise.resolve({ limited: false })),
}));
jest.mock("../../components/LoadingButton", () => ({ children, onClick }) => <button onClick={onClick}>{children}</button>);
jest.mock("./LifeDiaryFormModal", () => ({ entry, onDelete }) => <button onClick={() => onDelete(entry)}>delete entry</button>);
jest.mock("../../components/toolPage/ToolHeader", () => () => null);

import { getLifeDiaryEntries } from "../../services/lifeDiary";
import { runOrQueue } from "../../offline/outbox";
import toast from "react-hot-toast";
import { cacheSet, lifeDiaryCacheKey } from "../../utils/offlineCache";
import LifeDiary from "./LifeDiary";

const entry = (id, entryDate) => ({ id, entryDate, location: { name: "Sagres" }, bestMoment: `moment ${id}`, images: [] });

// Regression: the date showed as "2026-09-21" whatever the language.
it("dates each entry the way the app language does", async () => {
  getLifeDiaryEntries.mockResolvedValue({ entries: [entry("l1", "2026-09-21")], totalCount: 1 });

  render(<MemoryRouter><LifeDiary /></MemoryRouter>);

  expect(await screen.findByText("21 sept")).toBeInTheDocument();
});

describe("the diary by pages", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getLifeDiaryEntries.mockReset();
  });

  it("offers the rest when there are more entries than the first page", async () => {
    getLifeDiaryEntries.mockResolvedValueOnce({ entries: [entry("l1", "2026-09-21")], totalCount: 2 });

    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    expect(await screen.findByRole("button", { name: "common.loadMore" })).toBeInTheDocument();
  });

  it("loads the next entries from where the list ends, without repeating any", async () => {
    getLifeDiaryEntries
      .mockResolvedValueOnce({ entries: [entry("l1", "2026-09-21")], totalCount: 2 })
      .mockResolvedValueOnce({ entries: [entry("l1", "2026-09-21"), entry("l2", "2026-09-01")], totalCount: 2 });
    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "common.loadMore" }));

    expect(await screen.findByText("moment l2")).toBeInTheDocument();
    expect(getLifeDiaryEntries).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 1 }));
    expect(screen.getAllByText("moment l1")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "common.loadMore" })).not.toBeInTheDocument();
  });

  it("says it could not load more and keeps what it has", async () => {
    getLifeDiaryEntries
      .mockResolvedValueOnce({ entries: [entry("l1", "2026-09-21")], totalCount: 2 })
      .mockRejectedValueOnce(new Error("offline"));
    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "common.loadMore" }));

    await screen.findByText("moment l1");
    expect(toast.error).toHaveBeenCalledWith("lifeDiary.loadMoreError");
    expect(screen.getByRole("button", { name: "common.loadMore" })).toBeInTheDocument();
  });

  it("stops offering more when a page comes back empty although the total promised more", async () => {
    getLifeDiaryEntries
      .mockResolvedValueOnce({ entries: [entry("l1", "2026-09-21")], totalCount: 5 })
      .mockResolvedValueOnce({ entries: [], totalCount: 5 });
    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "common.loadMore" }));

    await screen.findByText("moment l1");
    expect(screen.queryByRole("button", { name: "common.loadMore" })).not.toBeInTheDocument();
  });
});

describe("deleting an entry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getLifeDiaryEntries.mockReset();
    getLifeDiaryEntries.mockResolvedValue({ entries: [entry("l1", "2026-09-21"), entry("l2", "2026-09-01")], totalCount: 2 });
  });

  // Regression: the diary asked in a modal, while the packing list let a delete be undone.
  it("takes it off at once, without asking, and lets it be undone in its place", async () => {
    render(<MemoryRouter><LifeDiary /></MemoryRouter>);
    await screen.findByText("moment l1");

    await userEvent.click(screen.getAllByRole("button", { name: "Sagres" })[0]);
    await userEvent.click(screen.getByRole("button", { name: "delete entry" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("moment l1")).not.toBeInTheDocument();
    render(toast.custom.mock.calls.at(-1)[0]);
    await userEvent.click(screen.getByRole("button", { name: "common.undo" }));

    expect(screen.getAllByText(/moment l\d/).map((node) => node.textContent)).toEqual(["moment l1", "moment l2"]);
    expect(runOrQueue).not.toHaveBeenCalled();
  });
});

it("shows the entries kept from the last visit when there is no connection, without offering more", async () => {
  localStorage.clear();
  cacheSet(lifeDiaryCacheKey("user-1"), [entry("l1", "2026-09-21")]);
  getLifeDiaryEntries.mockRejectedValue(Object.assign(new Error("Failed to fetch"), { isNetworkError: true }));

  render(<MemoryRouter><LifeDiary /></MemoryRouter>);

  expect(await screen.findByText("moment l1")).toBeInTheDocument();
  expect(screen.getByText("common.showingCachedData")).toBeInTheDocument();
  expect(screen.queryByText("common.loadMore")).not.toBeInTheDocument();
});

describe("how entries read", () => {
  it("puts them under their month, and says whether they would go back", async () => {
    getLifeDiaryEntries.mockResolvedValue({
      entries: [{ ...entry("l1", "2026-09-21"), wouldReturn: true }, { ...entry("l2", "2026-08-01"), wouldReturn: false }], totalCount: 2,
    });

    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "septiembre de 2026" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "agosto de 2026" })).toBeInTheDocument();
    expect(screen.getByText("lifeDiary.wouldReturnBadge")).toBeInTheDocument();
    expect(screen.getByText("lifeDiary.wouldNotReturnBadge")).toBeInTheDocument();
  });

  it("is named by its day when it has no place, so it can still be opened", async () => {
    getLifeDiaryEntries.mockResolvedValue({ entries: [{ ...entry("l1", "2026-09-21"), location: null }], totalCount: 1 });

    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    expect(await screen.findByRole("button", { name: /21 de septiembre/ })).toBeInTheDocument();
  });

  it("unfolds what else was written without opening the form", async () => {
    getLifeDiaryEntries.mockResolvedValue({ entries: [{ ...entry("l1", "2026-09-21"), memories: "Un día largo" }], totalCount: 1 });
    render(<MemoryRouter><LifeDiary /></MemoryRouter>);

    await userEvent.click(await screen.findByRole("button", { name: "lifeDiary.readMore" }));

    expect(screen.getByText("Un día largo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "delete entry" })).not.toBeInTheDocument();
  });
});
