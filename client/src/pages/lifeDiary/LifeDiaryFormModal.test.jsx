import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../services/lifeDiary", () => ({ createLifeDiaryEntry: jest.fn(), updateLifeDiaryEntry: jest.fn() }));
jest.mock("../../offline/outbox", () => ({ newEntityId: jest.fn(() => "new-entry-id"), runOrQueue: jest.fn() }));
jest.mock("../itinerary/sectionsForm/GalleryUpload", () => ({ images, onChange }) => (
  <button type="button" onClick={() => onChange([...images, new File(["x"], "sagres.jpg")])}>add photo</button>
));
jest.mock("../../components/form/AutocompleteObjectInput", () => () => null);
jest.mock("../../components/form/SubmitButton", () => () => <button type="submit">save</button>);
jest.mock("../../components/form/InputForm", () => {
  const { useController } = require("react-hook-form");
  const Field = ({ name, label, control }) => {
    const { field } = useController({ name, control });
    return <input aria-label={label} {...field} value={field.value ?? ""} />;
  };
  return { InputForm: Field, TextAreaForm: Field };
});

import LifeDiaryFormModal from "./LifeDiaryFormModal";
import toast from "react-hot-toast";
import { CHANGE_KINDS, COLLECTIONS } from "@tobeatraveller/shared";
import { createLifeDiaryEntry } from "../../services/lifeDiary";
import { newEntityId, runOrQueue } from "../../offline/outbox";

const renderForm = (onClose = jest.fn()) => {
  render(<MemoryRouter><LifeDiaryFormModal onClose={onClose} onSaved={jest.fn()} /></MemoryRouter>);
  return onClose;
};

const clickOutside = () => fireEvent.click(document.querySelector(".sheet__backdrop"));

describe("LifeDiaryFormModal: leaving", () => {
  it("closes at once, with a click outside, when nothing was written", () => {
    const onClose = renderForm();

    clickOutside();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Regression: a click outside closed the form and threw away a whole entry, photos included.
  it("asks before throwing away what was written, instead of closing", () => {
    const onClose = renderForm();
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });

    clickOutside();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("editProfile.discardChanges")).toBeInTheDocument();
  });

  it("asks the same with Escape, and closes once they choose to discard", () => {
    const onClose = renderForm();
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });

    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "common.discard" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("goes on with the entry when they decide to keep editing", () => {
    const onClose = renderForm();
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });
    clickOutside();

    fireEvent.click(screen.getAllByRole("button", { name: "common.cancel" }).at(-1));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText("editProfile.discardChanges")).not.toBeInTheDocument();
    expect(screen.getByLabelText("lifeDiary.bestMomentLabel")).toHaveValue("Atardecer en Sagres");
  });
});

// Regression: a page with nothing written was saved, and earned the "First page" badge.
describe("LifeDiaryFormModal: an empty page", () => {
  beforeEach(() => jest.clearAllMocks());

  it("asks to write something or add a photo, and does not save it", async () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("validation.diaryEntryEmpty"));
    expect(createLifeDiaryEntry).not.toHaveBeenCalled();
  });

  // Regression: a date left half written showed the browser's own warning, a third look for errors.
  it("checks the fields itself, without the browser's own warning", () => {
    renderForm();

    const form = screen.getByRole("button", { name: "save" }).closest("form");

    expect(form.noValidate).toBe(true);
  });

  it("saves a page with something written", async () => {
    runOrQueue.mockResolvedValue({ queued: false, result: {} });
    renderForm();
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });

    fireEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => expect(runOrQueue).toHaveBeenCalled());
  });
});

// Regression: the server had saved the entry but its answer was lost, and trying again made a second one.
describe("LifeDiaryFormModal: trying again an entry with photos", () => {
  const sentIds = () => createLifeDiaryEntry.mock.calls.map(([formData]) => JSON.parse(formData.get("entry")).id);
  const save = async (times) => {
    fireEvent.click(screen.getByRole("button", { name: "save" }));
    await waitFor(() => expect(createLifeDiaryEntry).toHaveBeenCalledTimes(times));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(times));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    newEntityId.mockReturnValueOnce("first-id").mockReturnValueOnce("second-id");
    createLifeDiaryEntry.mockRejectedValue(Object.assign(new Error("Timeout"), { isNetworkError: true }));
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "add photo" }));
  });
  afterEach(() => newEntityId.mockReset().mockReturnValue("new-entry-id"));

  it("sends the same id, so the API does not save it twice", async () => {
    await save(1);
    await save(2);

    expect(sentIds()).toEqual(["first-id", "first-id"]);
  });

  it("sends another id when something was written meanwhile, so the change is not lost", async () => {
    await save(1);
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });
    await save(2);

    expect(sentIds()).toEqual(["first-id", "second-id"]);
  });
});

describe("LifeDiaryFormModal: saving without a connection", () => {
  beforeEach(() => jest.clearAllMocks());

  it("keeps a new page with its own id to send later, and says it was saved offline", async () => {
    runOrQueue.mockResolvedValue({ queued: true });
    const onSaved = jest.fn();
    render(<MemoryRouter><LifeDiaryFormModal onClose={jest.fn()} onSaved={onSaved} /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("lifeDiary.bestMomentLabel"), { target: { value: "Atardecer en Sagres" } });

    fireEvent.click(screen.getByRole("button", { name: "save" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ queued: true }));
    expect(runOrQueue).toHaveBeenCalledWith(expect.objectContaining({
      collection: COLLECTIONS.LIFE_DIARY,
      kind: CHANGE_KINDS.CREATE,
      entityId: "new-entry-id",
      payload: expect.objectContaining({ id: "new-entry-id", bestMoment: "Atardecer en Sagres" }),
    }));
    expect(createLifeDiaryEntry).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("offline.savedOffline");
  });
});

describe("LifeDiaryFormModal: what most people leave empty", () => {
  it("keeps it behind more details for a new entry", () => {
    renderForm();
    expect(screen.queryByLabelText("lifeDiary.memoriesLabel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "vanLog.moreDetails" }));

    expect(screen.getByLabelText("lifeDiary.memoriesLabel")).toBeInTheDocument();
    expect(screen.getByLabelText("lifeDiary.dateLabel")).toBeInTheDocument();
  });

  it("shows it when the entry being edited has some of it, and lets it be deleted", () => {
    const entry = { id: "l1", entryDate: "2026-09-21", bestMoment: "Sagres", memories: "Un día largo", wouldReturn: true, images: [] };
    const onDelete = jest.fn();
    render(<MemoryRouter><LifeDiaryFormModal entry={entry} onClose={jest.fn()} onSaved={jest.fn()} onDelete={onDelete} /></MemoryRouter>);

    expect(screen.getByLabelText("lifeDiary.memoriesLabel")).toHaveValue("Un día largo");
    expect(screen.getByRole("button", { name: "lifeDiary.wouldReturnYes" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "lifeDiary.deleteEntry" }));

    expect(onDelete).toHaveBeenCalledWith(entry);
  });
});
