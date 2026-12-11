import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import GalleryUpload from "./GalleryUpload";
import ImageUpload from "./ImageUpload";
import { shrinkImage } from "../../../utils/shrinkImage";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("../../../utils/shrinkImage", () => ({ shrinkImage: jest.fn() }));

const photo = (name) => new File(["x"], name, { type: "image/jpeg" });
const lighter = (file) => new File(["y"], `small-${file.name}`, { type: "image/jpeg" });

const deferredShrinks = () => {
  const pending = [];
  shrinkImage.mockImplementation((file) => new Promise((resolve) => pending.push(() => resolve(lighter(file)))));
  return { finishAll: async () => { await act(async () => { pending.splice(0).forEach((finish) => finish()); }); } };
};

const choose = (container, selector, ...files) =>
  act(async () => { fireEvent.change(container.querySelector(selector), { target: { files } }); });

beforeAll(() => {
  global.URL.createObjectURL = jest.fn(() => "blob:preview");
  global.URL.revokeObjectURL = jest.fn();
});

describe("GalleryUpload", () => {
  let latest;
  const Gallery = () => {
    const [images, setImages] = useState([]);
    latest = images;
    return <GalleryUpload images={images} onChange={setImages} />;
  };

  // Regression: a save pressed while the photos were being made lighter left them out of the trip.
  it("holds the photos at once and swaps each for its lighter copy when ready", async () => {
    const shrinks = deferredShrinks();
    const { container } = render(<Gallery />);

    await choose(container, "#gallery-upload-input", photo("a.jpg"));
    expect(latest.map((file) => file.name)).toEqual(["a.jpg"]);

    await shrinks.finishAll();
    expect(latest.map((file) => file.name)).toEqual(["small-a.jpg"]);
  });

  // Regression: two photos added in quick succession kept only the second.
  it("keeps every photo added in quick succession", async () => {
    const shrinks = deferredShrinks();
    const { container } = render(<Gallery />);

    await choose(container, "#gallery-upload-input", photo("a.jpg"));
    await choose(container, "#gallery-upload-input", photo("b.jpg"));
    await shrinks.finishAll();

    expect(latest.map((file) => file.name)).toEqual(["small-a.jpg", "small-b.jpg"]);
  });
});

describe("ImageUpload", () => {
  it("hands over the photo at once, then its lighter copy", async () => {
    const shrinks = deferredShrinks();
    const onUpload = jest.fn();
    const { container } = render(<ImageUpload onUpload={onUpload} imageUrl="" />);

    await choose(container, "#image-upload-input", photo("cover.jpg"));
    expect(onUpload).toHaveBeenLastCalledWith(expect.objectContaining({ name: "cover.jpg" }));

    await shrinks.finishAll();
    expect(onUpload).toHaveBeenLastCalledWith(expect.objectContaining({ name: "small-cover.jpg" }));
  });

  it("does not bring back a photo replaced before its lighter copy was ready", async () => {
    const shrinks = deferredShrinks();
    const onUpload = jest.fn();
    const { container } = render(<ImageUpload onUpload={onUpload} imageUrl="" />);

    await choose(container, "#image-upload-input", photo("first.jpg"));
    await choose(container, "#image-upload-input", photo("second.jpg"));
    await shrinks.finishAll();

    expect(onUpload).toHaveBeenLastCalledWith(expect.objectContaining({ name: "small-second.jpg" }));
    expect(onUpload).not.toHaveBeenCalledWith(expect.objectContaining({ name: "small-first.jpg" }));
  });
});
