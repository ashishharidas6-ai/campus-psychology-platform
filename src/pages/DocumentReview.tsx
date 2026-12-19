import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileText, Check, Eye, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { documents } from "@/data/sampleData";
import { toast } from "@/components/ui/sonner";

export default function DocumentReview() {
  const navigate = useNavigate();
  const [isConfirmed, setIsConfirmed] = useState(false);

  const document = documents[0]; // Show first document for demo

  const extractedFields = document.extractedFields || {
    "Student Name": "Arjun Mehta",
    "Student ID": "SC2023001",
    "Date of Issue": "2024-11-10",
    "Diagnosis": "Adjustment disorder with anxiety",
    "Recommended Accommodations": "Extended exam time, reduced course load",
    "Valid Until": "2024-12-10",
  };

  const handleConfirm = () => {
    toast.success("Document confirmed and approved");
    navigate("/counselor/dashboard");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/counselor/dashboard")} size="sm">
          ← Back to Dashboard
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Document Review
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Extracted Fields */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                Extracted Fields
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Review all extracted information from the PDF
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3 p-4">
                {Object.entries(extractedFields).map(([key, value]) => (
                  <div key={key} className="flex justify-between items-start p-3 rounded-lg border border-slate-200 bg-white">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase">
                        {key}
                      </p>
                      <p className="text-sm text-slate-900 break-words">
                        {value}
                      </p>
                    </div>
                    <Check className="w-4 h-4 text-teal-600" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* PDF Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                PDF Preview
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {document.fileName}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 p-4">
              <div className="flex flex-col items-center justify-center h-96 bg-slate-100 rounded-xl border border-slate-200">
                <div className="flex flex-col items-center gap-3">
                  <FileText className="w-16 h-16 text-slate-400" />
                  <p className="text-sm text-slate-600">PDF Preview Placeholder</p>
                  <p className="text-xs text-slate-400">
                    {document.fileName} • {(document.fileSize / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                  <Eye className="w-3 h-3" />
                  <span>Preview not available - placeholder shown</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Confirmation */}
        <Card className="border-amber-100 bg-amber-50/50">
          <CardContent className="pt-0 p-6">
            <div className="flex items-start gap-3">
              <Checkbox
                checked={isConfirmed}
                onCheckedChange={setIsConfirmed}
                className="mt-1"
              />
              <div>
                <p className="text-sm font-medium text-slate-900">
                  I have checked every field above
                </p>
                <p className="text-xs text-slate-500">
                  Please verify all extracted information is accurate before
                  confirming.
                </p>
              </div>
            </div>
          </CardContent>
          <CardFooter className="pt-4">
            <Button
              onClick={handleConfirm}
              disabled={!isConfirmed}
              className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white"
            >
              Confirm & Approve Document
            </Button>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}