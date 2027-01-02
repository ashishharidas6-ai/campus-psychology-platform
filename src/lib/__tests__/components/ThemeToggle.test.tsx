import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeToggle } from "@/components/ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("light", "dark");
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("renders a light mode button when no theme is stored", () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /Light mode/ });
    expect(button).toBeInTheDocument();
    expect(button.querySelector("svg")).toBeInTheDocument();
  });

  it("switches from light to dark with one tap", () => {
    localStorage.setItem("campus-care-ui-theme", "light");
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: /Light mode/ }));

    expect(screen.getByRole("button", { name: /Dark mode/ })).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("switches from dark to light with the next tap", () => {
    localStorage.setItem("campus-care-ui-theme", "dark");
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole("button", { name: /Dark mode/ }));

    expect(screen.getByRole("button", { name: /Light mode/ })).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("persists theme to localStorage", () => {
    localStorage.setItem("campus-care-ui-theme", "light");
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /Light mode/ });
    fireEvent.click(button);
    expect(localStorage.getItem("campus-care-ui-theme")).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: /Dark mode/ }));
    expect(localStorage.getItem("campus-care-ui-theme")).toBe("light");
  });
});
