import { useState, useEffect } from "react";
import { Check, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import { documents, type DocumentItem } from "@/data/sampleData";
import { getDocuments } from "@/lib/api";
import { toast } from "sonner";

export default function DocumentReview() {
  const [docsList, setDocsList] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDocuments().then((data) => {
      setDocsList(data);
      setLoading(false);
    });
  }, []);

  const handleReview = (id: string, status: "reviewed" | "rejected") => {
    setDocsList((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
    toast.success(`Document marked as ${status}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Document Review & OCR Validation
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Review extracted fields from student uploaded documents.
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Uploaded Documents ({docsList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Verify extracted student metadata against official records
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading documents...</p>
          ) : docsList.length > 0 ? (
            <div className="space-y-6">
              {docsList.map((doc) => (
                <div
                  key={doc.id}
                  className="p-5 rounded-2xl border border-[#D4E4E1] bg-[#EEF5F4]/40 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D4E4E1]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-[#D4E4E1] flex items-center justify-center text-teal-700 shadow-sm">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-[#1B2F3A]">{doc.fileName}</p>
                        <p className="text-xs text-slate-600">
                          Uploaded by {doc.studentName} • {doc.uploadedAt}
                        </p>
                      </div>
                    </div>
                    <StatusChip status={doc.status} />
                  </div>

                  {doc.extractedFields && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-teal-800 uppercase tracking-wider">
                        Extracted Fields (AI OCR)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-3.5 rounded-xl border border-[#D4E4E1]">
                        {Object.entries(doc.extractedFields).map(([key, val]) => (
                          <div key={key} className="text-xs">
                            <span className="font-medium text-slate-500">{key}:</span>{" "}
                            <span className="font-semibold text-[#1B2F3A]">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {doc.status === "pending" && (
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        size="sm"
                        onClick={() => handleReview(doc.id, "reviewed")}
                        className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Approve & Verify
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReview(doc.id, "rejected")}
                        className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No documents to review"
              description="Student uploaded documents will appear here."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
