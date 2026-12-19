import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, FileText, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";
import { uploadDocument } from "@/lib/api";

export default function DocumentUpload() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) handleFileSelect(droppedFile);
  };

  const handleFileSelect = (selectedFile: File) => {
    if (selectedFile.type !== "application/pdf") {
      toast.error("Only PDF files are allowed");
      return;
    }
    if (selectedFile.size > MAX_SIZE) {
      toast.error("File size exceeds 10 MB limit");
      return;
    }
    setFile(selectedFile);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      await uploadDocument(file, "user-1");
      toast.success("Document uploaded successfully");
      setFile(null);
      navigate("/counselor/documents/review");
    } catch (error: any) {
      toast.error(error.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/counselor/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Document Upload
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Upload Document
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              PDF only. Maximum file size: 10 MB.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`
                border-2 border-dashed rounded-2xl p-8 text-center transition-colors
                ${dragActive
                  ? "bg-teal-50 border-teal-200"
                  : "bg-white border-slate-200 hover:border-teal-400"
              }`}
            >
              <div className="flex flex-col items-center justify-center gap-3">
                <Upload className="w-8 h-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-700">
                  Click to upload or drag and drop
                </p>
                <p className="text-xs text-slate-500">
                  PDF only • Max 10 MB
                </p>
                <Button
                  onClick={() => {
                    const input = document.getElementById("file-input") as HTMLInputElement;
                    input?.click();
                  }}
                  variant="outline"
                  size="sm"
                >
                  Browse Files
                </Button>
                <input
                  id="file-input"
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileSelect(f);
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {file && (
          <Card className="border-teal-200 bg-teal-50/50">
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Selected File
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center gap-3 p-4">
                <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center text-teal-600">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(file.size / 1024 / 1024).toFixed(2)} MB • PDF
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={removeFile}
                  className="text-slate-500 hover:text-slate-900"
                >
                  Remove
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="w-full bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center gap-2"
        >
          {uploading ? (
            <>
              <CheckCircle className="w-4 h-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Upload Document
            </>
          )}
        </Button>
      </main>
    </div>
  );
}