import { render, screen } from "@testing-library/react";
import SectionHeader from "./SectionHeader";

describe("SectionHeader", () => {
  it("heads its section with a level 2 heading that can name it", () => {
    render(
      <section aria-labelledby="trips-title">
        <SectionHeader title="Rutas" titleId="trips-title" />
      </section>
    );

    expect(screen.getByRole("heading", { level: 2, name: "Rutas" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Rutas" })).toBeInTheDocument();
  });

  it("shows the subtitle and the section's action", () => {
    render(<SectionHeader title="Rutas" subtitle="Para ir en furgo"><a href="/explore">Ver todas</a></SectionHeader>);

    expect(screen.getByText("Para ir en furgo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todas" })).toHaveAttribute("href", "/explore");
  });
});
