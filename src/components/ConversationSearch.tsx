import { useState } from "react";
import { Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ConversationSearchProps {
  conversations: Array<{
    id: string;
    studentName: string;
    counselorName: string;
    unreadCount: number;
    status?: "online" | "offline" | "away";
  }>;
  onFilterChange?: (filtered: ConversationSearchProps["conversations"]) => void;
  placeholder?: string;
}

interface FilterState {
  search: string;
  unreadOnly: boolean;
  onlineOnly: boolean;
}

export function ConversationSearch({
  conversations,
  onFilterChange,
  placeholder = "Search students…",
}: ConversationSearchProps) {
  const [filter, setFilter] = useState<FilterState>({
    search: "",
    unreadOnly: false,
    onlineOnly: false,
  });

  const filtered = conversations.filter((conv) => {
    const name = (conv.studentName || conv.counselorName || "").toLowerCase();
    const matchesSearch = name.includes(filter.search.toLowerCase());
    const matchesUnread = !filter.unreadOnly || conv.unreadCount > 0;
    const matchesOnline =
      !filter.onlineOnly || conv.status === "online";
    return matchesSearch && matchesUnread && matchesOnline;
  });

  if (onFilterChange) {
    onFilterChange(filtered);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400" />
        <Input
          placeholder={placeholder}
          value={filter.search}
          onChange={(e) => setFilter({ ...filter, search: e.target.value })}
          className="text-sm bg-[#EEF5F4]/50 border-[#D4E4E1] rounded-xl pl-9"
        />
      </div>
      <div className="flex items-center gap-3 px-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setFilter({ ...filter, unreadOnly: !filter.unreadOnly })
          }
          className={cn(
            "text-xs px-2 py-1.5",
            filter.unreadOnly ? "bg-teal-100 text-teal-700 border-teal-200" : ""
          )}
        >
          <Filter className="w-3 h-3 mr-1" />
          Unread only
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setFilter({ ...filter, onlineOnly: !filter.onlineOnly })
          }
          className={cn(
            "text-xs px-2 py-1.5",
            filter.onlineOnly ? "bg-emerald-100 text-emerald-700 border-emerald-200" : ""
          )}
        >
          Online only
        </Button>
        <span className="text-[10px] text-slate-400 ml-auto">
          {filtered.length} of {conversations.length}
        </span>
      </div>
    </div>
  );
}