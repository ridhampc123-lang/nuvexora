"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  FolderKanban,
  History,
  Key,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sliders,
  UserCheck,
  UserX,
  Loader2,
  Save,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  useEmployeeAccessProfileQuery,
  useUpdateEmployeeAccountStatusMutation,
  useResetEmployeeAccessMutation,
  useUpdateAdminEmployeeMutation,
  useAdminProjectsQuery,
} from "@/hooks/use-api-queries";
import { useAuth } from "@/providers/auth-provider";
import { AdminModal } from "@/components/admin/admin-modal";
import type {
  EmployeeAccessProfileResponse,
  PermissionAuditLogItem,
  PermissionResourceItem,
} from "@/types/access";

export default function EmployeeProfilePage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params.id || "");
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const { data, isLoading, isError, error } = useEmployeeAccessProfileQuery(employeeId);
  const updateStatusMutation = useUpdateEmployeeAccountStatusMutation(employeeId);
  const resetAccessMutation = useResetEmployeeAccessMutation(employeeId);
  const updateEmployeeMutation = useUpdateAdminEmployeeMutation();
  const { data: allProjects = [] } = useAdminProjectsQuery();

  const [activeTab, setActiveTab] = useState<"overview" | "summary" | "history">("overview");
  const [editState, setEditState] = useState<any>(null);
  const [confirmModal, setConfirmModal] = useState<
    | { type: "status"; status: "active" | "suspended" | "deactivated" }
    | { type: "reset" }
    | null
  >(null);

  const profileData = data as EmployeeAccessProfileResponse | undefined;
  const employee = profileData?.employee;
  const resources = profileData?.resources || [];
  const permissions = profileData?.permissions || [];
  const summary = profileData?.summary;
  const auditHistory = profileData?.auditHistory || [];

  useEffect(() => {
    if (employee) {
      setEditState({
        department: employee.department || "",
        designation: employee.designation || "",
        salary: employee.salary || 0,
        employmentType: employee.employmentType || "FULL_TIME",
        phone: employee.phone || "",
        country: employee.country || "",
        emergencyContact: employee.emergencyContact || "",
        skills: Array.isArray(employee.skills) ? employee.skills.join(", ") : employee.skills || "",
        technologyStack: Array.isArray(employee.technologyStack)
          ? employee.technologyStack.join(", ")
          : employee.technologyStack || "",
        address: employee.address || "",
        notes: employee.notes || "",
        assignedProjects: (employee.assignedProjects || []).map((p: any) =>
          typeof p === "object" && p ? p._id : p
        ),
      });
    }
  }, [employee]);

  const handleSaveProfile = () => {
    if (!editState || !employee) return;
    updateEmployeeMutation.mutate(
      {
        id: employee._id,
        department: editState.department,
        designation: editState.designation,
        salary: Number(editState.salary) || 0,
        employmentType: editState.employmentType,
        phone: editState.phone,
        country: editState.country,
        emergencyContact: editState.emergencyContact,
        skills: String(editState.skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        technologyStack: String(editState.technologyStack || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        address: editState.address,
        notes: editState.notes,
        assignedProjects: editState.assignedProjects,
      },
      {
        onSuccess: () => toast.success("Employee profile and project assignments saved."),
        onError: (err: any) => toast.error(err?.message || "Failed to update employee profile."),
      }
    );
  };

  const handleConfirmAction = async () => {
    if (!confirmModal) return;
    try {
      if (confirmModal.type === "status") {
        await updateStatusMutation.mutateAsync(confirmModal.status);
        toast.success(`Employee account status updated to ${confirmModal.status}.`);
      } else if (confirmModal.type === "reset") {
        await resetAccessMutation.mutateAsync();
        toast.success("All employee page permissions revoked immediately.");
      }
      setConfirmModal(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Action failed.");
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold">Loading employee profile & access state...</p>
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          Unable to Load Employee Profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {(error as any)?.response?.data?.message || (error as any)?.message || "Employee record not found or access restricted."}
        </p>
        <button
          onClick={() => router.push("/admin/employees")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Employee Directory
        </button>
      </div>
    );
  }

  const delegableResources = resources.filter((r) => !r.isSuperAdminOnly);
  const permMap = new Map(permissions.map((p) => [p.resourceKey, p]));
  const assignedResourcesList = delegableResources.filter(
    (r) => (permMap.get(r.resourceKey)?.allowedActions?.length || 0) > 0
  );
  const unassignedResourcesList = delegableResources.filter(
    (r) => (permMap.get(r.resourceKey)?.allowedActions?.length || 0) === 0
  );

  const accountStatus = employee.accountStatus || "active";

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/employees"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Employee Management</span>
        </Link>

        <div className="text-xs font-mono text-slate-400">
          Record ID: {employee._id} · Rev #{summary?.revision || 1}
        </div>
      </div>

      {/* Executive Employee Identity & Access Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-lg shadow-blue-600/20 shrink-0">
              {employee.name?.charAt(0).toUpperCase() || "E"}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {employee.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {employee.employeeId}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                    accountStatus === "active"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                      : accountStatus === "suspended"
                      ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                      : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                  }`}
                >
                  Account: {accountStatus}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400">
                  <Briefcase className="w-3.5 h-3.5" />
                  {employee.designation} · {employee.department}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  {employee.email}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                  Role: {employee.linkedUser?.role || employee.role || "EMPLOYEE"}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Access Management Controls */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isSuperAdmin ? (
              <Link
                href={`/admin/employees/${employee._id}/access`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs tracking-wide shadow-lg shadow-blue-600/30 transition-all"
              >
                <Key className="w-4 h-4" />
                <span>MANAGE PAGE ACCESS</span>
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>Super Admin Only: Manage Access</span>
              </div>
            )}
          </div>
        </div>

        {/* Required Employee Profile Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Employee ID</div>
            <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {employee.employeeId}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Department</div>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {employee.department}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Designation</div>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {employee.designation}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Employment Status</div>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 uppercase">
              {(employee.employmentType || "FULL_TIME").replace("_", " ")}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Account Status</div>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 capitalize">
              {accountStatus}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60">
            <div className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">Assigned Pages</div>
            <div className="text-xs font-extrabold text-blue-700 dark:text-blue-300 mt-0.5">
              {summary?.assignedPagesCount || 0} pages · {summary?.totalActionsCount || 0} actions
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase text-slate-400">Last Permission Update</div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
              {summary?.lastPermissionUpdate
                ? new Date(summary.lastPermissionUpdate).toLocaleString()
                : "Never configured"}
            </div>
          </div>
        </div>

        {/* Account Status Actions (Super Admin Only) */}
        {isSuperAdmin && employee.linkedUser?.role !== "SUPER_ADMIN" && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Instant Account Policy: Suspending or deactivating blocks protected routes, APIs, and active sessions immediately. Reactivating restores only explicitly assigned permissions.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {accountStatus !== "active" && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ type: "status", status: "active" })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Activate Account</span>
                </button>
              )}
              {accountStatus !== "suspended" && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ type: "status", status: "suspended" })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 text-xs font-bold cursor-pointer"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>Suspend</span>
                </button>
              )}
              {accountStatus !== "deactivated" && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ type: "status", status: "deactivated" })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Deactivate</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "overview"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Profile & Project Assignments</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("summary")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "summary"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Permission Summary ({assignedResourcesList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "history"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Access History ({auditHistory.length})</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW & PROFILE */}
      {activeTab === "overview" && editState && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3">
              Employee HR & Corporate Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Department</label>
                <input
                  type="text"
                  value={editState.department}
                  onChange={(e) => setEditState({ ...editState, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Designation</label>
                <input
                  type="text"
                  value={editState.designation}
                  onChange={(e) => setEditState({ ...editState, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Employment Type</label>
                <select
                  value={editState.employmentType}
                  onChange={(e) => setEditState({ ...editState, employmentType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERN">Intern</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Phone</label>
                <input
                  type="tel"
                  value={editState.phone}
                  onChange={(e) => setEditState({ ...editState, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Country</label>
                <input
                  type="text"
                  value={editState.country}
                  onChange={(e) => setEditState({ ...editState, country: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Salary ($)</label>
                <input
                  type="number"
                  value={editState.salary}
                  onChange={(e) => setEditState({ ...editState, salary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300">Skills (Comma separated)</label>
                <input
                  type="text"
                  value={editState.skills}
                  onChange={(e) => setEditState({ ...editState, skills: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300">Technology Stack (Comma separated)</label>
                <input
                  type="text"
                  value={editState.technologyStack}
                  onChange={(e) => setEditState({ ...editState, technologyStack: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300">Internal HR Notes</label>
                <textarea
                  value={editState.notes}
                  onChange={(e) => setEditState({ ...editState, notes: e.target.value })}
                  className="w-full h-20 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm outline-none focus:border-blue-500 resize-none"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={updateEmployeeMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 disabled:opacity-50 cursor-pointer"
              >
                {updateEmployeeMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save Profile & Project Assignments</span>
              </button>
            </div>
          </div>

          {/* Right: Assigned Projects */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-blue-500" />
              <span>Project Assignments</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Controls record-level access when the employee has scoped Project Management permissions.
            </p>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {allProjects.length === 0 ? (
                <p className="text-xs text-slate-500">No projects found.</p>
              ) : (
                allProjects.map((proj: any) => {
                  const isAssigned = editState.assignedProjects.includes(proj._id);
                  return (
                    <label
                      key={proj._id}
                      className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                        isAssigned
                          ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800"
                          : "bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isAssigned}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setEditState((prev: any) => ({
                            ...prev,
                            assignedProjects: checked
                              ? [...prev.assignedProjects, proj._id]
                              : prev.assignedProjects.filter((id: string) => id !== proj._id),
                          }));
                        }}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {proj.title}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono truncate">
                          {proj.category} · {proj.status}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERMISSION SUMMARY */}
      {activeTab === "summary" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Current Access Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {assignedResourcesList.length} assigned module(s) · {unassignedResourcesList.length} restricted module(s) · Revision #{summary?.revision || 1}
              </p>
            </div>
            {isSuperAdmin && (
              <div className="flex flex-wrap items-center gap-2.5">
                {assignedResourcesList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ type: "reset" })}
                    className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
                  >
                    Revoke All Access
                  </button>
                )}
                <Link
                  href={`/admin/employees/${employee._id}/access`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Edit Page Permissions</span>
                </Link>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Assigned Pages */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Assigned Pages ({assignedResourcesList.length})</span>
                </h3>
              </div>

              {assignedResourcesList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  No pages assigned. This employee has zero module access by default.
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedResourcesList.map((res: PermissionResourceItem) => {
                    const perm = permMap.get(res.resourceKey);
                    const allowed = new Set(perm?.allowedActions || []);
                    const restricted = res.availableActions.filter(
                      (a) => !allowed.has(a.permissionKey)
                    );
                    return (
                      <div
                        key={res.resourceKey}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">
                              {res.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {res.route} · Scope: {perm?.scope || "assigned"}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {allowed.size} / {res.availableActions.length} actions
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {res.availableActions
                            .filter((a) => allowed.has(a.permissionKey))
                            .map((a) => (
                              <span
                                key={a.permissionKey}
                                className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] font-semibold border border-blue-200/70 dark:border-blue-800"
                              >
                                ✓ {a.label}
                              </span>
                            ))}
                        </div>

                        {restricted.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                            {restricted.map((a) => (
                              <span
                                key={a.permissionKey}
                                className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-400 text-[10px] font-medium"
                              >
                                ✕ {a.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Unassigned / Restricted Pages */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-extrabold text-slate-500 flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  <span>Unassigned & Restricted Pages ({unassignedResourcesList.length})</span>
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
                {unassignedResourcesList.map((res) => (
                  <div
                    key={res.resourceKey}
                    className="p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/70 dark:border-slate-800/80"
                  >
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {res.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      {res.category} · {res.route}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ACCESS HISTORY AUDIT TRAIL */}
      {activeTab === "history" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-blue-500" />
                <span>Immutable Permission Audit Trail</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Every page grant, action modification, revocation, and account status change is permanently logged.
              </p>
            </div>
          </div>

          {auditHistory.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No permission change history recorded for this employee yet.
            </div>
          ) : (
            <div className="space-y-3">
              {auditHistory.map((log: PermissionAuditLogItem) => (
                <div
                  key={log._id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          log.action === "GRANT_PAGE"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : log.action === "REVOKE_PAGE" || log.action === "RESET_ACCESS"
                            ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                            : log.action === "STATUS_CHANGE"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                        }`}
                      >
                        {log.action.replace("_", " ")}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {log.resourceName || log.resourceKey}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Rev #{log.revision}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Performed by <strong className="text-slate-800 dark:text-slate-200">{log.adminName || log.adminEmail}</strong>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-400 uppercase font-bold mb-1">Previous</div>
                      <pre className="whitespace-pre-wrap break-all text-slate-600 dark:text-slate-400">
                        {log.previousPermissions ? JSON.stringify(log.previousPermissions) : "None"}
                      </pre>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-slate-400 uppercase font-bold mb-1">New</div>
                      <pre className="whitespace-pre-wrap break-all text-slate-800 dark:text-slate-200">
                        {log.newPermissions ? JSON.stringify(log.newPermissions) : "Revoked"}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <AdminModal
          isOpen={Boolean(confirmModal)}
          onClose={() => setConfirmModal(null)}
          title={
            confirmModal.type === "reset"
              ? "Confirm Revoke All Access"
              : `Confirm Account ${confirmModal.status.toUpperCase()}`
          }
        >
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-amber-800 dark:text-amber-200">
                  Immediate Security Effect
                </div>
                <p>
                  {confirmModal.type === "reset"
                    ? `This will immediately revoke all module and action permissions for ${employee.name} across all open tabs and API sessions.`
                    : confirmModal.status === "active"
                    ? `This will reactivate ${employee.name}'s account and restore only their explicitly assigned permissions.`
                    : `This will immediately ${confirmModal.status} ${employee.name}'s account, invalidate active sessions, and block all protected access.`}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={updateStatusMutation.isPending || resetAccessMutation.isPending}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm Action
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
