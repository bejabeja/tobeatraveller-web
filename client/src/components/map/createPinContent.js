// What is drawn on a pin ("2", a moon) says little when read aloud: screen readers get its name
// instead, or nothing without one. As text and not as HTML, since people write the names.
export const createPinContent = ({ className, drawing, name }) => {
  const pin = document.createElement("div");
  pin.className = className;

  const drawn = document.createElement("span");
  drawn.setAttribute("aria-hidden", "true");
  drawn.innerHTML = drawing;

  pin.append(drawn);
  if (!name) return pin;

  const spoken = document.createElement("span");
  spoken.className = "visually-hidden";
  spoken.textContent = name;
  pin.append(spoken);
  return pin;
};
