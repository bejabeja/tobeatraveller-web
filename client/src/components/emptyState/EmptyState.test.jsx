import { render, screen } from "@testing-library/react";
import EmptyState from "./EmptyState";

describe("EmptyState", () => {
  it("says what is missing and offers the way on", () => {
    render(<EmptyState title="Sin gastos" text="Todavía no hay apuntes."><button type="button">Añadir gasto</button></EmptyState>);

    expect(screen.getByRole("heading", { name: "Sin gastos" })).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay apuntes.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Añadir gasto" })).toBeInTheDocument();
  });
});
