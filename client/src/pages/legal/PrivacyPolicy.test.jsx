import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, vars) => (vars?.returnObjects ? [`${key}#1`, `${key}#2`] : vars?.date ? `${key}: ${vars.date}` : key),
    i18n: { resolvedLanguage: "fr" },
  }),
}));
jest.mock("../../hooks/usePageMeta", () => ({ usePageMeta: jest.fn() }));

import PrivacyPolicy from "./PrivacyPolicy";

describe("PrivacyPolicy", () => {
  // Regression: the date read "10 December 2026" in every language.
  it("dates the policy in the reader's language", () => {
    render(<MemoryRouter><PrivacyPolicy /></MemoryRouter>);

    expect(screen.getByText("legalPrivacy.lastUpdated: 19 décembre 2026")).toBeInTheDocument();
  });
});
