import { useEffect, useId, useRef, useState } from "react";

// The keyboard for a field with suggestions under it: the arrows go through them, Enter takes the
// one marked and Escape closes them. Gives what the field, the list and each option need.
export const useSuggestionKeys = (suggestions, { onChoose, onClose }) => {
  const listId = useId();
  const listRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const isOpen = suggestions.length > 0;
  const optionId = (index) => `${listId}-${index}`;

  useEffect(() => setActiveIndex(-1), [suggestions]);
  useEffect(() => {
    listRef.current?.children[activeIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex]);

  const onKeyDown = (event) => {
    if (!isOpen || event.nativeEvent?.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = activeIndex < 0 && step < 0 ? 0 : activeIndex;
      setActiveIndex((from + step + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      onChoose(suggestions[activeIndex]);
    } else if (event.key === "Escape") {
      // Only the suggestions close: a dialog around the field must stay open.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === "Tab") {
      onClose();
    }
  };

  return {
    inputProps: {
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-expanded": isOpen,
      "aria-controls": isOpen ? listId : undefined,
      "aria-activedescendant": isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined,
      onKeyDown,
    },
    listProps: { id: listId, ref: listRef, role: "listbox" },
    optionProps: (index) => ({
      id: optionId(index),
      role: "option",
      "aria-selected": index === activeIndex,
      onClick: () => onChoose(suggestions[index]),
    }),
  };
};
