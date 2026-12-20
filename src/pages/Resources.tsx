import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Search, CheckCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listResources } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import type { Resource } from "@/data/sampleData";

export default function Resources() {
  const user = getCurrentUser();
  const [resourcesList, setResourcesList] = useState<Resource[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const data = await listResources(user.id);
    setResourcesList(data.filter((r) => r.published));
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("resources")) loadData();
    });
  }, [loadData]);

  const filtered = resourcesList.filter(
    (r) =>
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Wellness Guides & Resources
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Clinically reviewed self-care guides, coping strategies, and mental health toolkits.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search guides by topic or keyword..."
          className="pl-10 bg-white border-[#D4E4E1] rounded-xl"
        />
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading wellness resources...</p>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((res) => (
            <Link key={res.id} to={`/student/resources/${res.id}`} className="group">
              <Card className="rounded-2xl border-[#D4E4E1] hover:border-teal-600 transition-all shadow-sm h-full flex flex-col justify-between bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                      {res.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                      <CheckCircle className="w-3.5 h-3.5" />
                      Published
                    </span>
                  </div>
                  <CardTitle className="text-lg font-heading text-[#1B2F3A] group-hover:text-teal-700 transition-colors">
                    {res.title}
                  </CardTitle>
                  <CardDescription className="text-slate-600 text-xs line-clamp-3 mt-1">
                    {res.summary}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0 flex items-center justify-between text-xs text-slate-500">
                  <span>Last reviewed: {res.lastReviewedAt}</span>
                  <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                    <BookOpen className="w-3.5 h-3.5" />
                    Read
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No matching resources found.</p>
      )}
    </div>
  );
}
