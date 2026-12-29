import { act, fireEvent, render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("react-hot-toast", () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock("../../hooks/useWebPush", () => ({
  PUSH_STATUSES: { UNKNOWN: "unknown", UNSUPPORTED: "unsupported", NEEDS_INSTALL: "needs-install", BLOCKED: "blocked", OFF: "off", ON: "on" },
  useWebPush: jest.fn(),
}));

import toast from "react-hot-toast";
import { useWebPush } from "../../hooks/useWebPush";
import PushSetting from "./PushSetting";

const renderWith = (status, props = {}) => {
  const push = { status, turnOn: jest.fn().mockResolvedValue("on"), turnOff: jest.fn().mockResolvedValue("off") };
  useWebPush.mockReturnValue(push);
  const handlers = { onTurnedOn: jest.fn(), onInstall: jest.fn() };
  const view = render(<PushSetting pushEnabled {...handlers} {...props} />);
  return { ...push, ...handlers, ...view };
};
const tapSwitch = () => act(async () => fireEvent.click(screen.getByRole("switch")));

it("turns them on from off", async () => {
  const { turnOn, onTurnedOn } = renderWith("off");
  expect(screen.getByRole("switch")).not.toBeChecked();

  await tapSwitch();

  expect(turnOn).toHaveBeenCalled();
  expect(onTurnedOn).toHaveBeenCalled();
});

it("turns them off from on", async () => {
  const { turnOff } = renderWith("on");
  expect(screen.getByRole("switch")).toBeChecked();

  await tapSwitch();

  expect(turnOff).toHaveBeenCalled();
});

it("shows them off when the account has them off, whatever this browser says", () => {
  renderWith("on", { pushEnabled: false });

  expect(screen.getByRole("switch")).not.toBeChecked();
});

it("says so when they could not be changed", async () => {
  const { turnOn } = renderWith("off");
  turnOn.mockRejectedValue(new Error("down"));

  await tapSwitch();

  expect(toast.error).toHaveBeenCalledWith("webPush.failed");
});

it("leads to installing the site on an iPhone", () => {
  const { onInstall } = renderWith("needs-install");

  fireEvent.click(screen.getByRole("button"));

  expect(onInstall).toHaveBeenCalled();
});

it.each([["blocked", "webPush.blocked"], ["unsupported", "webPush.unsupported"]])("explains why there is no switch when %s", (status, hint) => {
  renderWith(status);

  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(screen.getByText(hint)).toBeInTheDocument();
});

it("is not there while the site has no pushes set up", () => {
  expect(renderWith("unknown").container).toBeEmptyDOMElement();
});
