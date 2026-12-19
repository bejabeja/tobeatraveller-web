import { isAppleMobileDevice } from "./installPrompt";

// iOS zooms the page in when a field with text under 16px gets the focus and leaves it zoomed:
// the page then scrolls sideways and the bars fixed to the window are cut off. With
// maximum-scale it no longer does, and pinching to zoom still works, as iOS ignores
// maximum-scale for the person's own gestures. Elsewhere it would stop pinching, so only on iOS.
const NO_FOCUS_ZOOM = "maximum-scale=1";

export const preventIosFocusZoom = (doc = document, nav = navigator) => {
  if (!isAppleMobileDevice(nav)) return;
  const viewport = doc.querySelector('meta[name="viewport"]');
  if (!viewport || viewport.content.includes(NO_FOCUS_ZOOM)) return;
  viewport.content = `${viewport.content}, ${NO_FOCUS_ZOOM}`;
};
