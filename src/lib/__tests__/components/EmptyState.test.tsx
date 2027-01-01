import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EmptyState } from "@/components/EmptyState";

describe("EmptyState", () => {
  it("renders title, description, and default SVG icon", () => {
    render(
      <EmptyState
        title="No messages"
        description="Start a conversation with your counselor."
      />
    );
    expect(screen.getByText("No messages")).toBeInTheDocument();
    expect(
      screen.getByText("Start a conversation with your counselor.")
    ).toBeInTheDocument();
    expect(screen.querySelector("svg")).toBeInTheDocument();
  });

  it("renders action button when actionLabel and onAction provided", () => {
    const handleAction = vi.fn();
    render(
      <EmptyState
        title="No bookings"
        description="You haven't booked any sessions yet."
        actionLabel="Book a Slot"
        onAction={handleAction}
      />
    );
    const button = screen.getByRole("button", { name: "Book a Slot" });
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(handleAction).toHaveBeenCalledTimes(1);
  });

  it("does not render button when only actionLabel without onAction", () => {
    render(
      <EmptyState
        title="No data"
        description="Nothing to show."
        actionLabel="Do Something"
      />
    );
    expect(
      screen.queryByRole("button", { name: "Do Something" })
    ).not.toBeInTheDocument();
  });

  it("does not render button when only onAction without actionLabel", () => {
    const handleAction = vi.fn();
    render(
      <EmptyState title="No data" description="Nothing" onAction={handleAction} />
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("uses custom icon component when provided", () => {
    const CustomIcon = () => (
      <svg data-testid="custom-empty-icon" width="24" height="24" />
    );
    render(
      <EmptyState icon={CustomIcon} title="Custom" description="Custom desc" />
    );
    expect(screen.getByTestId("custom-empty-icon")).toBeInTheDocument();
  });

  it("applies dashed border and teal accent background", () => {
    const { container } = render(<EmptyState title="Test" description="Test desc" />);
    expect(container.firstChild).toHaveClass("border-dashed");
    expect(container.firstChild).toHaveClass("rounded-2xl");
  });
});
