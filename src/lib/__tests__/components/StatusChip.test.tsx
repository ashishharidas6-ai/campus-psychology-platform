import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusChip } from "@/components/StatusChip";

const statuses = [
  "requested",
  "approved",
  "declined",
  "completed",
  "cancelled",
  "uploaded",
  "verified",
  "rejected",
  "open",
  "booked",
  "closed",
  "pending",
  "reviewed",
  "available",
  "unavailable",
] as const;

function expectedLabel(status: (typeof statuses)[number]): string {
  const labelMap: Record<string, string> = {
    requested: "Requested",
    approved: "Approved",
    declined: "Declined",
    completed: "Completed",
    cancelled: "Cancelled",
    uploaded: "Pending Review",
    verified: "Verified",
    rejected: "Rejected",
    pending: "Pending Review",
    reviewed: "Verified",
    open: "Open",
    booked: "Booked",
    closed: "Closed",
    available: "Available",
    unavailable: "Unavailable",
  };
  return labelMap[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}

describe("StatusChip", () => {
  it.each(statuses)("renders %s status with correct label and styling", (status) => {
    render(<StatusChip status={status} />);
    const label = expectedLabel(status);
    const chip = screen.getByText(label);
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveClass("border");
    expect(chip).toHaveClass("rounded-full");
    expect(chip).toHaveClass("text-xs");
    expect(chip).toHaveClass("font-semibold");
  });

  it("shows 'Requested' label for 'requested'", () => {
    render(<StatusChip status="requested" />);
    expect(screen.getByText("Requested")).toBeInTheDocument();
  });

  it("shows 'Declined' label for 'declined'", () => {
    render(<StatusChip status="declined" />);
    expect(screen.getByText("Declined")).toBeInTheDocument();
  });

  it("shows 'Pending Review' label for 'uploaded'", () => {
    render(<StatusChip status="uploaded" />);
    expect(screen.getByText("Pending Review")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<StatusChip status="approved" className="my-custom-class" />);
    expect(screen.getByText("Approved")).toHaveClass("my-custom-class");
  });

  it("falls back to status text for unknown status", () => {
    render(<StatusChip status="unknown-status" as any />);
    expect(screen.getByText("unknown-status")).toBeInTheDocument();
  });
});
