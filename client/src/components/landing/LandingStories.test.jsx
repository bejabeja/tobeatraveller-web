import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mockT = (key) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT, i18n: { language: "es" } }) }));
jest.mock("@tobeatraveller/shared", () => ({
  ...jest.requireActual("@tobeatraveller/shared/src/utils/formatLocale.js"),
  ...jest.requireActual("@tobeatraveller/shared/src/utils/constants/packingTemplates.js"),
}));
let mockReducedMotion;
jest.mock("../../hooks/useScreen", () => ({ usePrefersReducedMotion: () => mockReducedMotion }));

import LandingStories from "./LandingStories";

const open = (name) => {
  render(<MemoryRouter><LandingStories /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name }));
};
const shown = () => within(screen.getByRole("dialog")).getByRole("heading").textContent;
const endStory = () => fireEvent.animationEnd(screen.getByTestId("story-progress"));

beforeEach(() => { mockReducedMotion = false; });

it("opens the story that was tapped, with where to try it without an account", () => {
  open("landing.storyExpenseTitle");

  expect(shown()).toBe("landing.storyExpenseTitle");
  expect(screen.getByRole("link", { name: "landing.storyExpenseLink" })).toHaveAttribute("href", "/calculadora");
});

it("moves on by itself when a story ends", () => {
  open("landing.storyCopyTitle");
  endStory();

  expect(shown()).toBe("landing.storyExpenseTitle");
});

it("stays on the last story when it ends, and can play it again", () => {
  open("landing.storyChecklistTitle");
  endStory();

  expect(shown()).toBe("landing.storyChecklistTitle");
  fireEvent.click(screen.getByRole("button", { name: "landing.storiesPlay" }));
  expect(screen.getByRole("button", { name: "landing.storiesPause" })).toBeInTheDocument();
});

// Regression: after a tap on the text the focus is on no button, and the arrows did nothing.
it("goes back and forth with the arrow keys, wherever the focus is", () => {
  open("landing.storyCopyTitle");
  fireEvent.keyDown(document.body, { key: "ArrowRight" });
  expect(shown()).toBe("landing.storyExpenseTitle");

  fireEvent.keyDown(document.body, { key: "ArrowLeft" });
  expect(shown()).toBe("landing.storyCopyTitle");
});

it("resumes when moving on from a paused story", () => {
  open("landing.storyCopyTitle");
  fireEvent.click(screen.getByRole("button", { name: "landing.storiesPause" }));
  fireEvent.click(screen.getByRole("button", { name: "recap.next" }));

  expect(screen.getByRole("button", { name: "landing.storiesPause" })).toBeInTheDocument();
});

it("does not move by itself for whoever asked for less motion", () => {
  mockReducedMotion = true;
  open("landing.storyCopyTitle");

  expect(screen.queryByTestId("story-progress")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "landing.storiesPause" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "recap.next" })).toBeEnabled();
});

it("closes", () => {
  open("landing.storyCopyTitle");
  fireEvent.click(screen.getByRole("button", { name: "common.close" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
