import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MessageBubble } from "@/components/MessageBubble";

describe("MessageBubble", () => {
  it("renders sender message aligned right with teal background", () => {
    render(<MessageBubble text="Hello there" timestamp="10:30 AM" isSender />);
    const bubble = screen.getByText("Hello there");
    expect(bubble).toBeInTheDocument();
    const container = bubble.closest("div");
    expect(container).toHaveClass("ml-auto");
    expect(container).toHaveClass("bg-teal-700");
  });

  it("renders receiver message aligned left with sender name", () => {
    render(
      <MessageBubble
        text="Hi!"
        timestamp="10:31 AM"
        isSender={false}
        senderName="Dr. Sarah"
      />
    );
    expect(screen.getByText("Dr. Sarah")).toBeInTheDocument();
    expect(screen.getByText("Hi!")).toBeInTheDocument();
    expect(screen.getByText("10:31 AM")).toBeInTheDocument();
  });

  it("omits sender name when isSender is true", () => {
    render(
      <MessageBubble
        text="Hi!"
        timestamp="10:31 AM"
        isSender
        senderName="Dr. Sarah"
      />
    );
    expect(screen.queryByText("Dr. Sarah")).not.toBeInTheDocument();
  });

  it("applies whitespace-pre-wrap to long text", () => {
    const longText = "A".repeat(200);
    render(<MessageBubble text={longText} timestamp="10:30 AM" isSender />);
    const bubble = screen.getByText(longText);
    expect(bubble).toHaveStyle("white-space: pre-wrap");
  });
});
