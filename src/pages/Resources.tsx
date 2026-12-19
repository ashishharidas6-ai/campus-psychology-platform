import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Filter, FileText, Link as LinkIcon, Play, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { resources } from "@/data/sampleData";
import { getResources } from "@/lib/api";
import { useEffect } from "react";

export default function Resources() {
  const navigate = useNavigate();
  const [resourcesList, setResourcesList] = useState<typeof resources>([]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [loading, setLoading] = useState(false);

  const categories = ["All", ...new Set(resources.map((r) => r.category))];

  useEffect(() => {
    setLoading(true);
    getResources().then((data) => {
      setResourcesList(data);
      setLoading(false);
    });
  }, []);

  const filteredResources = categoryFilter === "All"
    ? resourcesList
    : resourcesList.filter((r) => r.category === categoryFilter);

  const fileTypeIcon = (type: string) => {
    switch (type) {
      case "pdf": return <FileText className="w-4 h-4" />;
      case "link": return <LinkIcon className="w-4 h-4" />;
      case "video": return <Play className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/student/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Resources
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search resources..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  categoryFilter === cat
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Resource Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-3 h-64 flex items-center justify-center">
              <p className="text-slate-500">Loading resources...</p>
            </div>
          ) : filteredResources.length > 0 ? (
            filteredResources.map((resource) => (
              <Card
                key={resource.id}
                onClick={() => navigate(`/student/resources/${resource.id}`)}
                className="cursor-pointer hover:shadow-md transition-shadow group"
              >
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 mb-3">
                    {fileTypeIcon(resource.fileType)}
                    <span className="text-xs text-slate-500 uppercase font-semibold">
                      {resource.fileType.toUpperCase()}
                    </span>
                  </div>
                  <CardTitle className="text-sm font-semibold text-slate-900 leading-snug">
                    {resource.title}
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {resource.description}
                  </CardDescription>
                  <div className="mt-4 flex items-center justify-between pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-1">
                      <Download className="w-3 h-3 text-slate-400" />
                      <span className="text-xs text-slate-500">{resource.downloads} downloads</span>
                    </div>
                    <span className="text-xs text-teal-600 font-medium">
                      Last reviewed: {resource.lastReviewed}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="col-span-3">
              <p className="text-slate-500 text-sm text-center py-8">
                No resources found in this category.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}