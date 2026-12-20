import { useState } from "react";
import { Upload, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import { uploadDocument } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { validatePdfSignature } from "@/lib/files";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function DocumentUpload() {
  const user = getCurrentUser();
  const [file, setFile] = useState<File | null>(null);
  const [studentRef, setStudentRef] = useState("SAMPLE-STU-001");
  const [docType, setDocType] = useState("Medical Certificate");
  const [extractedName, setExtractedName] = useState("");
  const [extractedId, setExtractedId] = useState("");
  const [extractedDate, setExtractedDate] = useState("");
  const [extractedNotes, setExtractedNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFileSelect = async (f: File) => {
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Only .pdf files are allowed");
      return;
    }
    try {
      await validatePdfSignature(f);
      setFile(f);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid PDF file");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const populateSampleExtraction = () => {
    setExtractedName("Student Sample A");
    setExtractedId(studentRef || "SAMPLE-STU-001");
    setExtractedDate(new Date().toISOString().split("T")[0]);
    setExtractedNotes("Sample extraction. Check every field.");
    toast.info("Sample extraction populated. Verify every field before saving.");
  };

  const handleUpload = async () => {
    if (!file || !user.id) return;
    setUploading(true);
    try {
      await uploadDocument(user.id, file, {
        studentRef,
        docType,
        extracted: {
          studentName: extractedName || studentRef,
          studentId: extractedId || studentRef,
          docType,
          issueDate: extractedDate || new Date().toISOString().split("T")[0],
          notes: extractedNotes || "Sample extraction. Check every field.",
        },
      });
      toast.success("Document saved to IndexedDB and queued for review");
      setFile(null);
      setExtractedName("");
      setExtractedId("");
      setExtractedDate("");
      setExtractedNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Counselor Document Scanner & Upload
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Counselor-only workflow: scan and upload sample PDF documents (max 10 MB, verified %PDF- signature).
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Upload PDF Document
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Maximum file size: 10 MB. Validated PDF format only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={cn(
              "border-2 border-dashed rounded-2xl p-8 text-center transition-colors",
              dragOver
                ? "border-teal-700 bg-teal-50/50"
                : "border-[#D4E4E1] bg-[#EEF5F4]/40 hover:bg-[#EEF5F4]"
            )}
          >
            <div className="w-12 h-12 rounded-full bg-white border border-[#D4E4E1] flex items-center justify-center mx-auto text-teal-700 mb-3 shadow-sm">
              <Upload className="w-6 h-6" />
            </div>
            {file ? (
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#1B2F3A]">
                  <FileText className="w-4 h-4 text-teal-700" />
                  <span>{file.name}</span>
                </div>
                <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-[#1B2F3A]">
                  Drag and drop a sample PDF here, or browse
                </p>
                <p className="text-xs text-slate-500">Stored locally in browser IndexedDB</p>
              </div>
            )}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              id="file-upload-input"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />
            <label
              htmlFor="file-upload-input"
              className="mt-4 inline-block px-4 py-2 bg-white border border-[#D4E4E1] text-[#1B2F3A] rounded-lg text-sm font-medium cursor-pointer hover:bg-slate-50 shadow-sm"
            >
              Select PDF File
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Sample Student Reference" id="doc-student-ref" required>
              <Input
                id="doc-student-ref"
                value={studentRef}
                onChange={(e) => setStudentRef(e.target.value)}
                placeholder="SAMPLE-STU-001"
                className="bg-white border-[#D4E4E1] rounded-xl"
              />
            </FormField>
            <FormField label="Document Type" id="doc-type" required>
              <Input
                id="doc-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                placeholder="Medical Certificate"
                className="bg-white border-[#D4E4E1] rounded-xl"
              />
            </FormField>
          </div>

          {/* Sample Extraction Section */}
          <div className="p-4 rounded-2xl bg-[#EEF5F4]/60 border border-[#D4E4E1] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#1B2F3A]">
                  Sample extraction. Check every field.
                </p>
                <p className="text-xs text-slate-600">
                  Demo extraction helper — verify all values before saving.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={populateSampleExtraction}
                className="border-[#D4E4E1] bg-white rounded-lg text-xs"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-teal-700" />
                Fill Sample Extraction
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Extracted Name" id="ext-name">
                <Input
                  id="ext-name"
                  value={extractedName}
                  onChange={(e) => setExtractedName(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl text-xs"
                />
              </FormField>
              <FormField label="Extracted ID" id="ext-id">
                <Input
                  id="ext-id"
                  value={extractedId}
                  onChange={(e) => setExtractedId(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl text-xs"
                />
              </FormField>
              <FormField label="Issue Date" id="ext-date">
                <Input
                  id="ext-date"
                  type="date"
                  value={extractedDate}
                  onChange={(e) => setExtractedDate(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl text-xs"
                />
              </FormField>
            </div>
            <FormField label="Verification Notes" id="ext-notes">
              <Input
                id="ext-notes"
                value={extractedNotes}
                onChange={(e) => setExtractedNotes(e.target.value)}
                placeholder="Sample extraction. Check every field."
                className="bg-white border-[#D4E4E1] rounded-xl text-xs"
              />
            </FormField>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
            >
              {uploading ? "Saving..." : "Save Document"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
