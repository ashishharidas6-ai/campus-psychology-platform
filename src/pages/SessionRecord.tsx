import { useState } from "react";
import { FileText, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/FormField";
import { toast } from "sonner";

export default function SessionRecord() {
  const [studentName, setStudentName] = useState("Arjun Mehta");
  const [studentId, setStudentId] = useState("SC2023001");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      toast.error("Please enter session notes");
      return;
    }

    setSaving(true);
    setTimeout(() => {
      toast.success("Session record securely saved");
      setSaving(false);
      setNotes("");
      setActionPlan("");
    }, 400);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Session Record & Notes
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Confidential clinical documentation for counseling sessions.
        </p>
      </div>

      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Clinical Notes Entry
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Records are encrypted and restricted to authorized counseling personnel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Student Name" id="student-name" required>
                <Input
                  id="student-name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="Student ID" id="student-id" required>
                <Input
                  id="student-id"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="Date" id="session-date" required>
                <Input
                  id="session-date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
            </div>

            <FormField label="Session Notes & Observations" id="notes" required>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter observations, symptoms discussed, and coping strategies..."
                className="h-32 bg-white border-[#D4E4E1] rounded-xl"
              />
            </FormField>

            <FormField label="Agreed Action Plan" id="action-plan">
              <Textarea
                id="action-plan"
                value={actionPlan}
                onChange={(e) => setActionPlan(e.target.value)}
                placeholder="Enter follow-up steps, self-care exercises, or next appointment goal..."
                className="h-24 bg-white border-[#D4E4E1] rounded-xl"
              />
            </FormField>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={saving}
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? "Saving..." : "Save Record"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
