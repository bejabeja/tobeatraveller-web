import { render, screen } from "@testing-library/react";
import CoverCredit from "./CoverCredit";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, values) => `${key}: ${values?.credit ?? ""}` }),
}));

const credit = { author: "Hervé Simon", license: "CC BY-SA 2.0", licenseUrl: null, sourceUrl: "https://commons.wikimedia.org/wiki/File:Tuscany.jpg" };

describe("CoverCredit", () => {
  it("names who took the photo and its licence, linking to the photo's page", () => {
    render(<CoverCredit credit={credit} />);

    const link = screen.getByRole("link", { name: "itinerary.coverCredit: Hervé Simon, CC BY-SA 2.0" });
    expect(link).toHaveAttribute("href", credit.sourceUrl);
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("gives the licence alone when the photo does not say who took it", () => {
    render(<CoverCredit credit={{ ...credit, author: null }} />);

    expect(screen.getByRole("link")).toHaveTextContent("itinerary.coverCredit: CC BY-SA 2.0");
  });

  it("shows nothing for a cover the owner uploaded", () => {
    const { container } = render(<CoverCredit credit={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("links nowhere but Commons", () => {
    const { container } = render(<CoverCredit credit={{ ...credit, sourceUrl: "javascript:alert(1)" }} />);

    expect(container).toBeEmptyDOMElement();
  });
});
