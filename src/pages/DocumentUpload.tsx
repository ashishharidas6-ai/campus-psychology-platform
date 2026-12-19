import { useState } from "react";
import { Upload, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { uploadDocument } from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function DocumentUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const f = e.dataTransfer.files[0];
      if (f.type !== "application/pdf") {
        toast.error("Only PDF files are allowed");
        return;
      }
      setFile(f);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      await uploadDocument(file, "user-1");
      toast.success("Document uploaded successfully");
      setFile(null);
    } catch {
      toast.error("Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Upload Document & AI OCR
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Upload medical certificates or referral PDFs for automated field extraction.
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Upload PDF Document
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Maximum file size: 10 MB. PDF format only.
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
                <p className="text-xs text-slate-500">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-[#1B2F3A]">
                  Drag and drop your PDF here, or browse
                </p>
                <p className="text-xs text-slate-500">Supports medical certificates and referrals</p>
              </div>
            )}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              id="file-upload-input"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  const f = e.target.files[0];
                  if (f.type !== "application/pdf") {
                    toast.error("Only PDF files are allowed");
                    return;
                  }
                  setFile(f);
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

          <div className="flex justify-end">
            <Button
              onClick={handleUpload}
              disabled={!file || uploading}
              className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
            >
              {uploading ? "Extracting & Uploading..." : "Upload & Run OCR"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
