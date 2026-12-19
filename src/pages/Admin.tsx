import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, UserPlus, ShieldAlert, FileText, Clock, ToggleRight, ToggleLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/StatusChip";
import { users, resources, onDutyRoster } from "@/data/sampleData";
import { inviteCounselor, toggleResourcePublish, getUsers, getOnDutyRoster } from "@/lib/api";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export default function Admin() {
  const navigate = useNavigate();
  const [inviteDialog, setInviteDialog] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  const handleInvite = async () => {
    if (!inviteName || !inviteEmail) return;
    setInviting(true);
    try {
      await inviteCounselor(inviteName, inviteEmail);
      toast.success("Counselor invited successfully");
      setInviteDialog(false);
      setInviteName("");
      setInviteEmail("");
    } catch (error) {
      toast.error("Failed to invite counselor");
    } finally {
      setInviting(false);
    }
  };

  const summaryCards = [
    { label: "Total Users", value: users.length, icon: User, color: "text-teal-600" },
    { label: "Counselors", value: users.filter((u) => u.role === "counselor").length, icon: ShieldAlert, color: "text-blue-600" },
    { label: "Students", value: users.filter((u) => u.role === "student").length, icon: User, color: "text-purple-600" },
    { label: "Pending Responses", value: "Fewer than 5", icon: Clock, color: "text-amber-600" },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate("/")} size="sm">
          ← Back to Landing
        </Button>
        <h1 className="text-lg font-semibold text-slate-900 font-heading">
          Admin Panel
        </h1>
        <div className="w-10" />
      </div>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryCards.map((card) => (
            <Card key={card.label}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">
                      {card.label}
                    </p>
                    <p className="text-2xl font-heading font-bold text-slate-900 mt-1">
                      {card.value}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                    <card.icon className="w-5 h-5" style={{ color: card.color === "text-teal-600" ? "#13807D" : card.color === "text-blue-600" ? "#2563eb" : card.color === "text-purple-600" ? "#7c3aed" : "#ca8a04" }} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* User List */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-slate-900">
                User Management
              </CardTitle>
              <Button
                size="sm"
                onClick={() => setInviteDialog(true)}
                className="flex items-center gap-1.5"
              >
                <UserPlus className="w-3 h-3" />
                Invite Counselor
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="divide-y divide-slate-100">
                {users.map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>
                    <StatusChip status={user.role as any} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* On-Duty Roster */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-slate-900">
                On-Duty Roster
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Manage counselor on-duty schedule
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="divide-y divide-slate-100">
                {onDutyRoster.map((roster) => (
                  <div key={roster.id} className="flex items-center justify-between p-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {roster.counselorName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {roster.date} • {roster.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" className="px-2 py-1">
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Resource List */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-900">
              Resource Library
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-slate-100">
              {resources.map((resource) => (
                <div key={resource.id} className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {resource.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {resource.category} • {resource.fileType.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">
                      {resource.isPublished ? "Published" : "Draft"}
                    </span>
                    <Switch
                      checked={resource.isPublished}
                      onCheckedChange={(checked) => {
                        toggleResourcePublish(resource.id).then(() => {
                          toast.success(
                            `Resource ${checked ? "published" : "unpublished"}`
                          );
                        });
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog open={inviteDialog} onOpenChange={setInviteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Counselor</DialogTitle>
            <DialogDescription>
              Add a new counselor to the platform
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Full Name</label>
              <Input
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="e.g. Dr. Sarah Johnson"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Email</label>
              <Input
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="e.g. sarah@college.edu"
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setInviteDialog(false)} variant="outline">
              Cancel
            </Button>
            <Button
              onClick={handleInvite}
              disabled={inviting || !inviteName || !inviteEmail}
              className="bg-teal-600 hover:bg-teal-700 text-white"
            >
              {inviting ? "Inviting..." : "Send Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}