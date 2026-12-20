import { useState, useEffect, useCallback } from "react";
import { Check, X, FileText, ExternalLink, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusChip } from "@/components/StatusChip";
import { EmptyState } from "@/components/EmptyState";
import { listDocuments, reviewDocument } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getPdfFile } from "@/lib/files";
import { subscribeToStore } from "@/lib/store";
import { formatISTDateTime } from "@/lib/time";
import type { DocumentItem } from "@/data/sampleData";
import { toast } from "sonner";

export default function DocumentReview() {
  const user = getCurrentUser();
  const [docsList, setDocsList] = useState<DocumentItem[]>([]);
  const [fileAvailability, setFileAvailability] = useState<Record<string, boolean>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      const data = await listDocuments(user.id);
      setDocsList(data);

      const availEntries = await Promise.all(
        data.map(async (d) => {
          const rec = await getPdfFile(d.fileRefId);
          return [d.id, Boolean(rec)] as const;
        })
      );
      setFileAvailability(Object.fromEntries(availEntries));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore((cols) => {
      if (cols.includes("documents")) loadData();
    });
  }, [loadData]);

  const handleOpenPdf = async (doc: DocumentItem) => {
    const rec = await getPdfFile(doc.fileRefId);
    if (!rec) {
      toast.error("File unavailable in browser storage");
      return;
    }
    const blob = new Blob([rec.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleReview = async (docId: string, status: "verified" | "rejected") => {
    if (!user.id || busyId) return;
    const reason = rejectReasons[docId]?.trim();
    if (status === "rejected" && !reason) {
      toast.error("Please enter a rejection reason");
      return;
    }

    setBusyId(docId);
    try {
      await reviewDocument(user.id, docId, status, reason);
      toast.success(`Document marked as ${status}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to review document");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Document Review & Verification
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Verify extracted sample fields and inspect stored PDF files.
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Uploaded Documents ({docsList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Sample extraction. Check every field before marking verified or rejected.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading documents...</p>
          ) : docsList.length > 0 ? (
            <div className="space-y-6">
              {docsList.map((doc) => {
                const fileExists = fileAvailability[doc.id] ?? false;

                return (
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
                            Ref: {doc.studentRef} • {doc.docType} • {formatISTDateTime(doc.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {fileExists ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenPdf(doc)}
                            className="border-[#D4E4E1] bg-white rounded-lg text-xs"
                          >
                            <ExternalLink className="w-3.5 h-3.5 mr-1 text-teal-700" />
                            View PDF
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                            <AlertCircle className="w-3.5 h-3.5" />
                            File unavailable
                          </span>
                        )}
                        <StatusChip status={doc.status} />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-teal-800 uppercase tracking-wider">
                        Sample extraction. Check every field.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-3.5 rounded-xl border border-[#D4E4E1]">
                        {Object.entries(doc.extracted).map(([key, val]) =>
                          val ? (
                            <div key={key} className="text-xs">
                              <span className="font-medium text-slate-500">{key}:</span>{" "}
                              <span className="font-semibold text-[#1B2F3A]">{val}</span>
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>

                    {doc.status === "rejected" && doc.rejectReason && (
                      <p className="text-xs text-rose-700 font-medium">
                        Rejection reason: {doc.rejectReason}
                      </p>
                    )}

                    {doc.status === "uploaded" && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-2">
                        <Input
                          value={rejectReasons[doc.id] || ""}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))
                          }
                          placeholder="Rejection reason (required if rejecting)..."
                          className="bg-white border-[#D4E4E1] rounded-lg text-xs sm:max-w-xs"
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            disabled={busyId === doc.id}
                            onClick={() => handleReview(doc.id, "verified")}
                            className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Verify
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === doc.id}
                            onClick={() => handleReview(doc.id, "rejected")}
                            className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg"
                          >
                            <X className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No documents to review"
              description="Uploaded PDF documents will appear here."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
