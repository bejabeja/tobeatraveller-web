import { act, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";

jest.mock("../../../../components/itineraries/map/Map", () => ({ places }) => <div data-testid="map">{places.map(({ name }) => name).join(",")}</div>);

import StopsMap from "./StopsMap";

const OnForm = ({ values }) => {
  const { control } = useForm({ defaultValues: values });
  return <StopsMap control={control} />;
};
const stop = (name, dayNumber, coordinates) => ({ dayNumber, infoPlace: { name, coordinates } });
const ASTURIAS = { coordinates: { lat: 43.36, lon: -5.85 } };

describe("StopsMap", () => {
  it("shows the stops that have a place, day by day", async () => {
    render(<OnForm values={{ destination: ASTURIAS, places: [stop("Cudillero", 2, { lat: 43.5, lon: -6.1 }), stop("Llanes", 1, { lat: 43.4, lon: -4.7 }), stop(undefined, 1)] }} />);

    expect(await screen.findByTestId("map")).toHaveTextContent("Llanes,Cudillero");
  });

  it("shows the destination before there are stops, and nothing when it is not known either", async () => {
    const { unmount } = render(<OnForm values={{ destination: ASTURIAS, places: [] }} />);
    expect(await screen.findByTestId("map")).toBeInTheDocument();
    unmount();

    render(<OnForm values={{ destination: { name: "Asturias" }, places: [] }} />);
    await act(async () => {});
    expect(screen.queryByTestId("map")).not.toBeInTheDocument();
  });
});
