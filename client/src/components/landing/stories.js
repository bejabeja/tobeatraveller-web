import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import { OPEN_CALCULATOR_PATH, OPEN_CHECKLIST_PATH } from "../../utils/openToolPaths";

export const STORIES = { COPY: "copy", EXPENSE: "expense", CHECKLIST: "checklist" };

// Each one leads to where it can be tried without an account.
export const STORY_LIST = [
  { id: STORIES.COPY, titleKey: "landing.storyCopyTitle", textKey: "landing.storyCopyText", linkKey: "landing.browse", path: EXPLORE_PATH },
  { id: STORIES.EXPENSE, titleKey: "landing.storyExpenseTitle", textKey: "landing.storyExpenseText", linkKey: "landing.storyExpenseLink", path: OPEN_CALCULATOR_PATH },
  { id: STORIES.CHECKLIST, titleKey: "landing.storyChecklistTitle", textKey: "landing.storyChecklistText", linkKey: "landing.storyChecklistLink", path: OPEN_CHECKLIST_PATH },
];
