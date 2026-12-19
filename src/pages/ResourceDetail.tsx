import { useParams, Link, useNavigate } from "react-router-dom";
import { FileText, Link as LinkIcon, Play, Download, Clock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { resources } from "@/data/sampleData";

export default function ResourceDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const resource = resources.find((r) => r.id === id);

  if (!resource) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center py-12 px-4">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-500 text-sm">Resource not found</p>
            <Button onClick={() => navigate("/student/resources")} variant="outline" mt="4">
              Back to Resources
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/student/resources")} size="sm">
          ← Back to Resources
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Resource Detail
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="grid lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                {resource.title}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {resource.category}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center text-teal-600">
                    {resource.fileType === "pdf" ? (
                      <FileText className="w-6 h-6" />
                    ) : resource.fileType === "link" ? (
                      <LinkIcon className="w-6 h-6" />
                    ) : (
                      <Play className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase font-semibold">
                      File Type
                    </p>
                    <p className="text-sm text-slate-900">{resource.fileType.toUpperCase()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Download className="w-4 h-4 text-slate-400" />
                  <p className="text-sm text-slate-900">{resource.downloads} downloads</p>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <p className="text-sm text-slate-900">
                    Last reviewed: {resource.lastReviewed}
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
                    Description
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {resource.description}
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="pt-4">
              {resource.fileUrl && resource.fileUrl.startsWith("http") ? (
                <Button
                  onClick={() => window.open(resource.fileUrl, "_blank")}
                  variant="outline"
                  className="w-full"
                >
                  <LinkIcon className="w-4 h-4 mr-2" />
                  Open External Link
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    // Simulate download
                  }}
                  className="w-full bg-teal-600 hover:bg-teal-700 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              )}
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Verification
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-teal-50 border border-teal-100">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Content Reviewed
                    </p>
                    <p className="text-xs text-slate-500">
                      This resource has been reviewed by the counseling team
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <Clock className="w-5 h-5 text-slate-400" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      Last Reviewed
                    </p>
                    <p className="text-xs text-slate-500">
                      {resource.lastReviewed}
                    </p>
                  </div>
                </div>
                <div className="pt-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
                    About This Resource
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    This resource is part of the campus mental health library
                    and is regularly reviewed by licensed counselors to ensure
                    accuracy and relevance.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}