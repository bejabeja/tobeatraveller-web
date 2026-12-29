import { AI_INTENTION_MAX_LENGTH } from "@tobeatraveller/shared";

export const ROUTE_INTERESTS = ["coves", "mountains", "villages", "food", "hikes", "dog"];
// The API takes longer routes, but past this the AI is cut short or runs out of time.
export const AI_PLAN_MAX_DAYS = 30;
export const AI_PLAN_DEFAULT_DAYS = 4;

// What the AI reads as the wishes: the chips picked, in the person's language, and what they wrote.
export const wishesText = (t, interests, intention) => (
  [interests.map((interest) => t(`planTrip.interest.${interest}`)).join(", "), intention.trim()]
    .filter(Boolean).join(". ").slice(0, AI_INTENTION_MAX_LENGTH)
);
