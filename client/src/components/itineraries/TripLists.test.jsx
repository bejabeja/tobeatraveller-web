import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, vars) => (vars ? `${key}:${Object.values(vars).join("/")}` : key) }) }));
jest.mock("../../services/packingChecklist", () => ({ getPackingLists: jest.fn() }));
jest.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
jest.mock("../../store/auth/authSelectors", () => ({ selectAuthUser: () => ({ id: "user-1" }) }));
jest.mock("../../hooks/usePackingListProgress", () => ({ usePackingListProgress: () => (list) => list }));
let mockRefetchAfterSync = () => {};
jest.mock("../../offline/useOutbox", () => ({ useRefetchAfterSync: (refetch) => { mockRefetchAfterSync = refetch; } }));

import { getPackingLists } from "../../services/packingChecklist";
import { cacheSet, packingListsCacheKey } from "../../utils/offlineCache";
import TripLists from "./TripLists";

it("lists the trip's packing lists and offers a new one for it", async () => {
  getPackingLists.mockResolvedValue({ lists: [
    { id: "l1", name: "Equipaje", itemCount: 12, checkedCount: 4, itinerary: { id: "t1", title: "Algarve" } },
    { id: "l2", name: "Otra", itemCount: 0, checkedCount: 0, itinerary: { id: "t9", title: "Otro" } },
  ] });

  render(<MemoryRouter><TripLists itineraryId="t1" /></MemoryRouter>);

  expect(await screen.findByRole("link", { name: /Equipaje/ })).toHaveAttribute("href", "/packing-checklist/l1");
  expect(screen.queryByText("Otra")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /packingChecklist.newListForTrip/ })).toHaveAttribute("href", "/packing-checklist?forTrip=t1");
});

it("says what a list is for while the trip has none", async () => {
  getPackingLists.mockResolvedValue({ lists: [] });

  render(<MemoryRouter><TripLists itineraryId="t1" /></MemoryRouter>);

  expect(await screen.findByText("packingChecklist.tripListsHint")).toBeInTheDocument();
});

it("shows the trip's lists kept from the last visit when there is no connection", async () => {
  cacheSet(packingListsCacheKey("user-1"), { lists: [
    { id: "l1", name: "Equipaje", itemCount: 12, checkedCount: 4, itinerary: { id: "t1", title: "Algarve" } },
  ] });
  getPackingLists.mockRejectedValue(Object.assign(new Error("Failed to fetch"), { isNetworkError: true }));

  render(<MemoryRouter><TripLists itineraryId="t1" /></MemoryRouter>);

  expect(await screen.findByRole("link", { name: /Equipaje/ })).toHaveAttribute("href", "/packing-checklist/l1");
});

it("asks for the lists again once what was ticked without a connection is sent", async () => {
  const list = { id: "l1", name: "Equipaje", itemCount: 12, checkedCount: 4, itinerary: { id: "t1", title: "Algarve" } };
  getPackingLists.mockResolvedValue({ lists: [list] });
  render(<MemoryRouter><TripLists itineraryId="t1" /></MemoryRouter>);
  await screen.findByText("packingChecklist.listProgress:4/12");
  getPackingLists.mockResolvedValue({ lists: [{ ...list, checkedCount: 5 }] });

  await act(async () => mockRefetchAfterSync());

  expect(await screen.findByText("packingChecklist.listProgress:5/12")).toBeInTheDocument();
});
