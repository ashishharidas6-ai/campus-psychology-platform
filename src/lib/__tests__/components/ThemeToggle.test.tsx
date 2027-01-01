import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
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

  it("renders a toggle button with system theme by default", () => {
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /System theme/ });
    expect(button).toBeInTheDocument();
    expect(button.querySelector("svg")).toBeInTheDocument();
  });

  it("cycles from system to light on click", () => {
    localStorage.setItem("campus-care-ui-theme", "system");
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /System theme/ });
    fireEvent.click(button);

    expect(screen.getByRole("button", { name: /Light mode/ })).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("cycles from light to dark on click", () => {
    localStorage.setItem("campus-care-ui-theme", "light");
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /Light mode/ });
    fireEvent.click(button);

    expect(screen.getByRole("button", { name: /Dark mode/ })).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("cycles from dark to system on click", () => {
    localStorage.setItem("campus-care-ui-theme", "dark");
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /Dark mode/ });
    fireEvent.click(button);

    expect(screen.getByRole("button", { name: /System theme/ })).toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement).not.toHaveClass("light");
  });

  it("persists theme to localStorage", () => {
    localStorage.setItem("campus-care-ui-theme", "system");
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /System theme/ });
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: /Light mode/ }));

    expect(localStorage.getItem("campus-care-ui-theme")).toBe("dark");
  });
});
