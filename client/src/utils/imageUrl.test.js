import { optimizedImageUrl } from "./imageUrl.js";

describe("optimizedImageUrl", () => {
  it("inserts f_auto,q_auto right after /upload/", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/v1/itineraries/abc.jpg";

    expect(optimizedImageUrl(url)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/itineraries/abc.jpg"
    );
  });

  it("adds a width transformation when width is given", () => {
    const url = "https://res.cloudinary.com/demo/image/upload/v1/itineraries/abc.jpg";

    expect(optimizedImageUrl(url, { width: 480 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_480/v1/itineraries/abc.jpg"
    );
  });

  it("leaves non-Cloudinary URLs untouched", () => {
    const url = "https://ui-avatars.com/api/?name=Jane&background=random";

    expect(optimizedImageUrl(url, { width: 480 })).toBe(url);
  });

  it("passes through falsy values without throwing", () => {
    expect(optimizedImageUrl(undefined)).toBeUndefined();
    expect(optimizedImageUrl("")).toBe("");
  });
});

describe("optimizedImageUrl for Unsplash photos", () => {
  // Regression: the official routes' photos came at 800 px wide to cards 180 px wide.
  it("asks for the width given, keeping the shape of the crop and a lighter compression", () => {
    const url = "https://images.unsplash.com/photo-1?w=800&h=533&auto=format&fit=crop&crop=focalpoint&fp-y=0.62";

    const resized = new URL(optimizedImageUrl(url, { width: 480 }));

    expect(resized.searchParams.get("w")).toBe("480");
    expect(resized.searchParams.get("h")).toBe("320");
    expect(resized.searchParams.get("q")).toBe("70");
    expect(resized.searchParams.get("fp-y")).toBe("0.62");
  });

  it("leaves the size of a photo with no width asked as it is", () => {
    const url = "https://images.unsplash.com/photo-1?w=800&h=533&auto=format&fit=crop";

    expect(new URL(optimizedImageUrl(url)).searchParams.get("w")).toBe("800");
  });
});
