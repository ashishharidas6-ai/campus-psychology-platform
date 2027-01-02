import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listResources } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import type { Resource } from "@/data/sampleData";
import { toast } from "sonner";

export default function ResourceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [resource, setResource] = useState<Resource | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listResources(user.id).then((list) => {
      setResource(list.find((r) => r.id === id) ?? null);
      setLoading(false);
    });
  }, [id, user.id]);

  if (loading) {
    return <p className="text-sm text-slate-500 py-8">Loading resource...</p>;
  }

  if (!resource) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-slate-500 text-sm">Resource not found</p>
        <Button
          onClick={() => navigate("/student/resources")}
          variant="outline"
          className="rounded-xl"
        >
          Back to Resources
        </Button>
      </div>
    );
  }

  const handleDownload = () => {
    const fileName = `${resource.title.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "wellness-guide"}.md`;
    const content = [
      `# ${resource.title}`,
      "",
      `Category: ${resource.category}`,
      `Last reviewed: ${resource.lastReviewedAt}`,
      "",
      "## Summary",
      resource.summary,
      "",
      "## Guide",
      resource.body,
    ].join("\n");
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${resource.title}`);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <Button
        variant="ghost"
        onClick={() => navigate("/student/resources")}
        className="text-slate-600 hover:text-[#1B2F3A] p-0 h-auto font-medium"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Resources
      </Button>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {resource.category}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 font-medium">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Clinically Verified</span>
            </div>
          </div>
          <CardTitle className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
            {resource.title}
          </CardTitle>
          <CardDescription className="text-sm text-slate-600">
            Last reviewed: {resource.lastReviewedAt} • {resource.downloads} student downloads
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 rounded-xl bg-[#EEF5F4]/60 border border-[#D4E4E1]">
            <p className="text-sm font-semibold text-[#1B2F3A] mb-1">Executive Summary</p>
            <p className="text-sm text-slate-700 leading-relaxed">{resource.summary}</p>
          </div>

          <div className="prose prose-slate max-w-none text-slate-700 leading-relaxed space-y-4">
            <p>{resource.body}</p>
          </div>

          <div className="pt-6 border-t border-[#D4E4E1] flex justify-end">
            <Button
              onClick={handleDownload}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl gap-2 font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Download Guide</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
