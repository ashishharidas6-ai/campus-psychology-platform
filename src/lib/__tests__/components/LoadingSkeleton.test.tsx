import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { LoadingCard, LoadingList } from "@/components/LoadingSkeleton";

describe("LoadingCard", () => {
  it("renders without crashing", () => {
    const { container } = render(<LoadingCard />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it("has card styling classes", () => {
    const { container } = render(<LoadingCard />);
    expect(container.firstChild).toHaveClass("border");
    expect(container.firstChild).toHaveClass("rounded-2xl");
    expect(container.firstChild).toHaveClass("bg-white");
  });

  it("contains skeleton pulse-animated elements", () => {
    const { container } = render(<LoadingCard />);
    const skeletons = container.querySelectorAll("[class*='animate-pulse']");
    expect(skeletons.length).toBeGreaterThan(0);
  });
});

describe("LoadingList", () => {
  it("renders 3 cards by default", () => {
    const { container } = render(<LoadingList />);
    const cards = container.querySelectorAll(".rounded-2xl.border");
    expect(cards.length).toBe(3);
  });

  it("renders specified count of cards", () => {
    const { container } = render(<LoadingList count={5} />);
    const cards = container.querySelectorAll(".rounded-2xl.border");
    expect(cards.length).toBe(5);
  });

  it("renders nothing when count is 0", () => {
    const { container } = render(<LoadingList count={0} />);
    const cards = container.querySelectorAll(".rounded-2xl.border");
    expect(cards.length).toBe(0);
  });
});
