import { useState, useEffect } from "react";
import { UserPlus, ShieldAlert, FileText, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import { users, resources, onDutyRoster, type User, type Resource } from "@/data/sampleData";
import { getUsers, getAllResources, inviteCounselor, toggleResourcePublish } from "@/lib/api";
import { toast } from "sonner";

export default function Admin() {
  const [usersList, setUsersList] = useState<User[]>(users);
  const [resourcesList, setResourcesList] = useState<Resource[]>(resources);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    Promise.all([getUsers(), getAllResources()]).then(([uData, rData]) => {
      setUsersList(uData);
      setResourcesList(rData);
    });
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) {
      toast.error("Please enter counselor name and email");
      return;
    }

    setInviting(true);
    try {
      const newCounselor = await inviteCounselor(inviteName.trim(), inviteEmail.trim());
      setUsersList((prev) => [...prev, newCounselor]);
      toast.success(`Counselor ${inviteName} invited successfully`);
      setInviteName("");
      setInviteEmail("");
    } catch {
      toast.error("Failed to invite counselor");
    } finally {
      setInviting(false);
    }
  };

  const handleTogglePublish = async (id: string) => {
    try {
      const updated = await toggleResourcePublish(id);
      setResourcesList((prev) =>
        prev.map((r) => (r.id === id ? { ...r, isPublished: updated.isPublished } : r))
      );
      toast.success(
        updated.isPublished ? "Resource published to students" : "Resource unpublished"
      );
    } catch {
      toast.error("Failed to update resource status");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
          Admin Console
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Manage campus mental health roster, invite counselors, and review resources.
        </p>
      </div>

      {/* Roster & Emergency On-Duty */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Campus Emergency Roster (Today)
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Current on-duty counselor and security helpline contacts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {onDutyRoster.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#D4E4E1] bg-[#EEF5F4]/40"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-teal-700" />
                    <span className="font-semibold text-[#1B2F3A]">{item.counselorName}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {item.email} • {item.phone}
                  </p>
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  {item.date}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invite Counselor */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Invite Counselor
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Add a new licensed counselor to Springfield College roster
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Counselor Name" id="counselor-name" required>
                <Input
                  id="counselor-name"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Dr. Jane Doe"
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="College Email" id="counselor-email" required>
                <Input
                  id="counselor-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="jane.doe@college.edu"
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={inviting}
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-lg"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                {inviting ? "Sending Invite..." : "Send Invite"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Resource Moderation */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Resource Moderation ({resourcesList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Review and publish or unpublish student wellness guides
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {resourcesList.map((res) => (
              <div
                key={res.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-[#D4E4E1] bg-white"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-teal-700" />
                    <span className="font-semibold text-[#1B2F3A]">{res.title}</span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        res.isPublished
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {res.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {res.category} • Reviewed on {res.lastReviewed} • {res.downloads} downloads
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleTogglePublish(res.id)}
                  className="border-[#D4E4E1] text-[#1B2F3A] rounded-lg"
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5 text-teal-700" />
                  {res.isPublished ? "Unpublish" : "Publish"}
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* All Users Roster */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Registered Users ({usersList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Complete list of students, counselors, and admins
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-[#D4E4E1]">
            {usersList.map((u) => (
              <div key={u.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium text-[#1B2F3A] text-sm">{u.name}</p>
                  <p className="text-xs text-slate-600">{u.email}</p>
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#EEF5F4] text-teal-800 capitalize border border-[#D4E4E1]">
                  {u.role}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
