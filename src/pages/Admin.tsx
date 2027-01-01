import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus, ShieldAlert, FileText, CheckCircle2, RotateCcw, Pencil, Check, X, Trash2, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/FormField";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import {
  addCounselorToRoster,
  getAdminSummary,
  inviteCounselor,
  listAuditEvents,
  listResources,
  listRoster,
  listUsers,
  removeRosterEntry,
  resetDemoData,
  setResourcePublished,
  setRosterEntry,
  updateRosterPhone,
} from "@/lib/api";
import { getCurrentUser, signOut, type PublicUser } from "@/lib/auth";
import { subscribeToStore } from "@/lib/store";
import { formatISTDateTime } from "@/lib/time";
import type { AuditEvent, Resource, RosterEntry } from "@/data/sampleData";
import { toast } from "sonner";

export default function Admin() {
  const user = getCurrentUser();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<{
    students: string;
    counselors: string;
    totalBookings: string;
    publishedResources: string;
    onDutyCount: string;
  } | null>(null);
  const [usersList, setUsersList] = useState<PublicUser[]>([]);
  const [resourcesList, setResourcesList] = useState<Resource[]>([]);
  const [rosterList, setRosterList] = useState<RosterEntry[]>([]);
  const [auditList, setAuditList] = useState<AuditEvent[]>([]);

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePhone, setInvitePhone] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviting, setInviting] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [editingRosterId, setEditingRosterId] = useState<string | null>(null);
  const [editingPhone, setEditingPhone] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [rosterToRemove, setRosterToRemove] = useState<RosterEntry | null>(null);
  const [readdingCounselorId, setReaddingCounselorId] = useState<string | null>(null);
  const [readdPhone, setReaddPhone] = useState("");
  const [readding, setReadding] = useState(false);

  const loadData = useCallback(async () => {
    if (!user.id) return;
    try {
      const [sumData, uData, rData, rosterData, auditData] = await Promise.all([
        getAdminSummary(user.id),
        listUsers(user.id),
        listResources(user.id),
        listRoster(),
        listAuditEvents(user.id),
      ]);
      setSummary(sumData);
      setUsersList(uData);
      setResourcesList(rData);
      setRosterList(rosterData);
      setAuditList(auditData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load admin console");
    }
  }, [user.id]);

  useEffect(() => {
    loadData();
    return subscribeToStore(() => {
      loadData();
    });
  }, [loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id) return;
    setInviting(true);
    try {
      await inviteCounselor(
        user.id,
        inviteName,
        inviteEmail,
        invitePassword,
        invitePhone
      );
      toast.success(`Counselor ${inviteName} invited successfully`);
      setInviteName("");
      setInviteEmail("");
      setInvitePhone("");
      setInvitePassword("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to invite counselor");
    } finally {
      setInviting(false);
    }
  };

  const handleTogglePublish = async (res: Resource) => {
    if (!user.id) return;
    try {
      const updated = await setResourcePublished(user.id, res.id, !res.published);
      toast.success(
        updated.published ? "Resource published to students" : "Resource unpublished"
      );
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update resource");
    }
  };

  const handleToggleRoster = async (entry: RosterEntry) => {
    if (!user.id) return;
    try {
      await setRosterEntry(user.id, entry.id, !entry.onDuty);
      toast.success(
        !entry.onDuty
          ? `${entry.name} is now on duty`
          : `${entry.name} removed from active duty`
      );
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update roster");
    }
  };

  const startEditingPhone = (entry: RosterEntry) => {
    setEditingRosterId(entry.id);
    setEditingPhone(entry.phone || "");
  };

  const cancelEditingPhone = () => {
    setEditingRosterId(null);
    setEditingPhone("");
  };

  const handleSavePhone = async (entry: RosterEntry) => {
    if (!user.id) return;
    const cleanPhone = editingPhone.trim();
    if (!cleanPhone) {
      toast.error("Phone number cannot be empty.");
      return;
    }
    setSavingPhone(true);
    try {
      await updateRosterPhone(user.id, entry.id, cleanPhone);
      toast.success(`Updated phone number for ${entry.name}`);
      setEditingRosterId(null);
      setEditingPhone("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update phone number");
    } finally {
      setSavingPhone(false);
    }
  };

  const handleRemoveRoster = async () => {
    if (!user.id || !rosterToRemove) return;
    try {
      await removeRosterEntry(user.id, rosterToRemove.id);
      toast.success(`${rosterToRemove.name} removed from the roster`);
      if (editingRosterId === rosterToRemove.id) {
        setEditingRosterId(null);
        setEditingPhone("");
      }
      setRosterToRemove(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove counselor from roster");
    }
  };

  const handleReaddToRoster = async (counselor: PublicUser) => {
    if (!user.id) return;
    const cleanPhone = readdPhone.trim();
    if (!cleanPhone) {
      toast.error("Phone number is required to add a counselor to the roster.");
      return;
    }
    setReadding(true);
    try {
      await addCounselorToRoster(user.id, counselor.id, cleanPhone);
      toast.success(`${counselor.name} added back to the roster`);
      setReaddingCounselorId(null);
      setReaddPhone("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add counselor to roster");
    } finally {
      setReadding(false);
    }
  };

  const offRosterCounselors = usersList.filter(
    (u) => u.role === "counselor" && !rosterList.some((r) => r.counselorId === u.id)
  );

  const handleResetDemo = async () => {
    if (!user.id) return;
    try {
      await resetDemoData(user.id);
      signOut();
      toast.success("Demo data reset to defaults");
      navigate("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reset demo data");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-bold text-[#1B2F3A]">
            Admin Console
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Manage on-duty roster, invite counselors, moderate resources, and reset demo data.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setResetDialogOpen(true)}
          className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl self-start"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          Reset Demo Data
        </Button>
      </div>

      {/* Privacy-Preserving Summary Cards (< 5 threshold) */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: "Students", value: summary.students },
            { label: "Counselors", value: summary.counselors },
            { label: "Bookings", value: summary.totalBookings },
            { label: "Published Guides", value: summary.publishedResources },
            { label: "On-Duty Staff", value: summary.onDutyCount },
          ].map((stat) => (
            <Card key={stat.label} className="rounded-2xl border-[#D4E4E1] shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 font-medium">{stat.label}</p>
                <p className="text-lg font-heading font-bold text-[#1B2F3A] mt-1">
                  {stat.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* On-Duty Roster */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            On-Duty Emergency Roster
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Toggle counselors on duty; Emergency Help reads live from this roster.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rosterList.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No counselors added yet. Invite a counselor below to list them on the Emergency Help page.
            </p>
          ) : (
            <div className="space-y-3">
              {rosterList.map((item) => {
                const isEditing = editingRosterId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#D4E4E1] bg-[#EEF5F4]/40"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-teal-700 shrink-0" />
                        <span className="font-semibold text-[#1B2F3A]">{item.name}</span>
                      </div>
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSavePhone(item);
                          }}
                          className="flex flex-wrap items-center gap-2 mt-2"
                        >
                          <Input
                            type="tel"
                            value={editingPhone}
                            onChange={(e) => setEditingPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            aria-label={`Phone number for ${item.name}`}
                            className="h-8 w-48 rounded-lg border-[#D4E4E1] bg-white text-sm"
                            autoFocus
                            disabled={savingPhone}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            disabled={savingPhone}
                            className="h-8 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white px-2.5"
                            aria-label={`Save phone number for ${item.name}`}
                          >
                            <Check className="w-3.5 h-3.5 mr-1" />
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={savingPhone}
                            onClick={cancelEditingPhone}
                            className="h-8 rounded-lg border-[#D4E4E1] px-2.5"
                            aria-label={`Cancel editing phone number for ${item.name}`}
                          >
                            <X className="w-3.5 h-3.5 mr-1" />
                            Cancel
                          </Button>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <p className="text-xs text-slate-600">
                            {item.phone || "No phone number added"}
                            {item.email ? ` • ${item.email}` : ""}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => startEditingPhone(item)}
                            className="h-6 px-2 text-xs text-[#0F766E] hover:text-[#115E59] hover:bg-teal-50 rounded-md"
                            aria-label={`Edit phone number for ${item.name}`}
                          >
                            <Pencil className="w-3 h-3 mr-1" />
                            Edit phone
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-medium text-slate-600">
                        {item.onDuty ? "On Duty" : "Off Duty"}
                      </span>
                      <Switch
                        checked={item.onDuty}
                        onCheckedChange={() => handleToggleRoster(item)}
                        aria-label={`Toggle on-duty status for ${item.name}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setRosterToRemove(item)}
                        className="h-8 px-2 text-xs text-rose-700 hover:text-rose-800 hover:bg-rose-50 rounded-lg"
                        aria-label={`Remove ${item.name} from roster`}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Remove
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {offRosterCounselors.length > 0 && (
            <div className="mt-5 pt-5 border-t border-[#D4E4E1]">
              <h4 className="text-sm font-semibold text-[#1B2F3A] mb-1">
                Not on Roster ({offRosterCounselors.length})
              </h4>
              <p className="text-xs text-slate-600 mb-3">
                Re-add removed counselors with a contact phone number to list them on Emergency Help again.
              </p>
              <div className="space-y-3">
                {offRosterCounselors.map((counselor) => {
                  const isReadding = readdingCounselorId === counselor.id;
                  return (
                    <div
                      key={counselor.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-[#D4E4E1] bg-white"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[#1B2F3A] text-sm">{counselor.name}</p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {counselor.email}
                        </p>
                        {isReadding && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleReaddToRoster(counselor);
                            }}
                            className="flex flex-wrap items-center gap-2 mt-2"
                          >
                            <Input
                              type="tel"
                              value={readdPhone}
                              onChange={(e) => setReaddPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              aria-label={`Phone number to re-add ${counselor.name}`}
                              className="h-8 w-48 rounded-lg border-[#D4E4E1] bg-white text-sm"
                              autoFocus
                              disabled={readding}
                            />
                            <Button
                              type="submit"
                              size="sm"
                              disabled={readding}
                              className="h-8 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white px-2.5"
                              aria-label={`Confirm re-adding ${counselor.name} to roster`}
                            >
                              <Check className="w-3.5 h-3.5 mr-1" />
                              Add
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={readding}
                              onClick={() => {
                                setReaddingCounselorId(null);
                                setReaddPhone("");
                              }}
                              className="h-8 rounded-lg border-[#D4E4E1] px-2.5"
                            >
                              <X className="w-3.5 h-3.5 mr-1" />
                              Cancel
                            </Button>
                          </form>
                        )}
                      </div>
                      {!isReadding && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setReaddingCounselorId(counselor.id);
                            setReaddPhone("");
                          }}
                          className="border-[#D4E4E1] text-[#0F766E] hover:text-[#115E59] hover:bg-teal-50 rounded-lg shrink-0"
                          aria-label={`Re-add ${counselor.name} to roster`}
                        >
                          <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                          Re-add to roster
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Counselor */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Invite Counselor
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Counselors added here are automatically listed on the Emergency Help page with their contact details.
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
                  placeholder="Dr. Full Name"
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="Campus Email" id="counselor-email" required>
                <Input
                  id="counselor-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="counselor@tkmce.ac.in"
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="Phone Number" id="counselor-phone" required>
                <Input
                  id="counselor-phone"
                  type="tel"
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  required
                  className="bg-white border-[#D4E4E1] rounded-xl"
                />
              </FormField>
              <FormField label="Initial Password (min 8 chars)" id="counselor-password" required>
                <Input
                  id="counselor-password"
                  type="password"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="••••••••"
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
                {inviting ? "Creating Account..." : "Invite Counselor"}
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
            Publish or unpublish student wellness guides
          </CardDescription>
        </CardHeader>
        <CardContent>
          {resourcesList.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No resources added yet.
            </p>
          ) : (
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
                        res.published
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {res.published ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {res.category} • Last reviewed: {res.lastReviewedAt}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleTogglePublish(res)}
                  className="border-[#D4E4E1] text-[#1B2F3A] rounded-lg"
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5 text-teal-700" />
                  {res.published ? "Unpublish" : "Publish"}
                </Button>
              </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Registered Users */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A]">
            Registered Users ({usersList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Active accounts (password hashes are never exposed)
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

      {/* Audit Log History */}
      <Card className="rounded-2xl border-[#D4E4E1] shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-heading text-[#1B2F3A] flex items-center gap-2">
            <History className="w-4 h-4 text-teal-700" />
            Audit Log History ({auditList.length})
          </CardTitle>
          <CardDescription className="text-slate-600 text-sm">
            Most recent administrative, roster, booking, and authentication events
          </CardDescription>
        </CardHeader>
        <CardContent>
          {auditList.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No audit events recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#D4E4E1] max-h-96 overflow-y-auto">
              {auditList.map((event) => {
                const actor = usersList.find((u) => u.id === event.actorId);
                const actionLabel = event.action.replace(/_/g, " ");
                return (
                  <div
                    key={event.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#1B2F3A] capitalize">
                          {actionLabel}
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#EEF5F4] text-teal-800 border border-[#D4E4E1] capitalize">
                          {event.entityType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        By {actor ? actor.name : event.actorId}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0">
                      {formatISTDateTime(event.at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        title="Reset Demo Data?"
        description="This will restore all seed users, slots, bookings, and resources, delete uploaded PDFs, and sign you out."
        confirmLabel="Reset Everything"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={handleResetDemo}
      />

      <ConfirmationDialog
        open={rosterToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setRosterToRemove(null);
        }}
        title="Remove counselor from roster?"
        description={
          rosterToRemove
            ? `Remove ${rosterToRemove.name} from the On-Duty Emergency Roster? They will no longer appear on the Emergency Help page.`
            : ""
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={handleRemoveRoster}
      />
    </div>
  );
}
