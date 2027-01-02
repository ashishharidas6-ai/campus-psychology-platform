import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConversationList } from "@/components/ConversationList";
import type { ConversationView } from "@/lib/api";
import type { MessageItem } from "@/data/sampleData";

const studentUser = { id: "student-1", name: "Alice Smith", role: "student" as const };
const counselorUser = { id: "counselor-1", name: "Dr. Sarah Johnson", role: "counselor" as const };

const conversations: ConversationView[] = [
  {
    id: "conv-1",
    studentId: "student-1",
    studentName: "Alice Smith",
    counselorId: "counselor-1",
    counselorName: "Dr. Sarah Johnson",
    participants: [
      { userId: "student-1", lastReadAt: null },
      { userId: "counselor-1", lastReadAt: null },
    ],
    createdAt: "2024-01-15T08:00:00Z",
    updatedAt: "2024-01-15T10:30:00Z",
    unreadCount: 0,
    canSend: true,
  },
  {
    id: "conv-2",
    studentId: "student-2",
    studentName: "Bob Jones",
    counselorId: "counselor-1",
    counselorName: "Dr. Sarah Johnson",
    participants: [
      { userId: "student-2", lastReadAt: null },
      { userId: "counselor-1", lastReadAt: null },
    ],
    createdAt: "2024-01-15T09:00:00Z",
    updatedAt: "2024-01-15T09:00:00Z",
    unreadCount: 0,
    canSend: true,
  },
];

const messages: MessageItem[] = [
  {
    id: "msg-1",
    conversationId: "conv-1",
    senderId: "counselor-1",
    senderName: "Dr. Sarah Johnson",
    body: "Hi there",
    sentAt: "2024-01-15T10:30:00Z",
  },
];

const renderConversationList = (props: {
  conversations?: ConversationView[];
  messages?: MessageItem[];
  user?: typeof studentUser;
  onSelect?: (convId: string) => void;
  activeConvId?: string | null;
}) =>
  render(
    <ConversationList
      conversations={props.conversations ?? []}
      messages={props.messages ?? []}
      user={props.user ?? studentUser}
      onSelect={props.onSelect ?? vi.fn()}
      activeConvId={props.activeConvId ?? null}
    />,
  );

describe("ConversationList", () => {
  it("renders empty state when no conversations", () => {
    renderConversationList({ conversations: [] });
    expect(screen.getByText("No conversations yet")).toBeInTheDocument();
  });

  it("renders counselor name for student role", () => {
    renderConversationList({ conversations, user: studentUser });
    expect(screen.getByText("Alice Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Jones")).toBeInTheDocument();
    expect(screen.getAllByText("Dr. Sarah Johnson")).toHaveLength(2);
  });

  it("renders student name for counselor role", () => {
    renderConversationList({ conversations, user: counselorUser });
    expect(screen.getByText("Alice Smith")).toBeInTheDocument();
    expect(screen.getByText("Bob Jones")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Sarah Johnson")).not.toBeInTheDocument();
  });

  it("shows last message body when present", () => {
    renderConversationList({ conversations: [conversations[0]], messages });
    expect(screen.getByText("Hi there")).toBeInTheDocument();
  });

  it("shows 'No messages yet' when no messages exist for a conversation", () => {
    renderConversationList({ conversations: [conversations[1]], messages: [] });
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
  });

  it("shows last message time", () => {
    renderConversationList({ conversations: [conversations[0]], messages });
    // 2024-01-15T10:30:00Z in IST (UTC+5:30) = 16:00
    expect(screen.getByText("16:00")).toBeInTheDocument();
  });

  it("shows unread count badge when there are unread messages", () => {
    const unreadMessages: MessageItem[] = [
      {
        id: "msg-1",
        conversationId: "conv-1",
        senderId: "counselor-1",
        senderName: "Dr. Sarah Johnson",
        body: "Hello",
        sentAt: "2024-01-15T10:30:00Z",
      },
      {
        id: "msg-2",
        conversationId: "conv-1",
        senderId: "counselor-1",
        senderName: "Dr. Sarah Johnson",
        body: "How are you?",
        sentAt: "2024-01-15T10:35:00Z",
      },
    ];
    renderConversationList({
      conversations: [conversations[0]],
      messages: unreadMessages,
      user: studentUser,
    });
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("does not show unread count badge when count is 0", () => {
    renderConversationList({ conversations: [conversations[1]], messages: [], user: studentUser });
    expect(screen.queryByText("2")).not.toBeInTheDocument();
  });

  it("highlights active conversation", () => {
    const { container } = renderConversationList({
      conversations,
      activeConvId: "conv-1",
    });
    const buttons = container.querySelectorAll("button");
    expect(buttons.length).toBe(2);
    expect(buttons[0]).toHaveClass("bg-teal-50");
    expect(buttons[0]).toHaveClass("border-l-4");
    expect(buttons[0]).toHaveClass("border-l-teal-700");
    expect(buttons[1]).not.toHaveClass("bg-teal-50");
  });

  it("calls onSelect with conversation id when clicked", () => {
    const onSelect = vi.fn();
    renderConversationList({ conversations: [conversations[0]], onSelect });
    fireEvent.click(screen.getByText("Dr. Sarah Johnson"));
    expect(onSelect).toHaveBeenCalledWith("conv-1");
  });

  it("applies disabled styling when canSend is false", () => {
    const disabledConversations: ConversationView[] = [
      { ...conversations[0], canSend: false },
    ];
    renderConversationList({ conversations: disabledConversations, user: studentUser });
    expect(screen.getByText("Dr. Sarah Johnson")).toHaveClass("opacity-70");
    expect(screen.getByText("Dr. Sarah Johnson")).toHaveClass("grayscale");
  });

  it("renders conversation items count matching conversations length", () => {
    renderConversationList({ conversations });
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);
  });
});
