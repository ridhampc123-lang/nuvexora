"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Key,
  Lock,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Loader2,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import {
  useEmployeeAccessProfileQuery,
  useSaveEmployeeAccessMutation,
  useResetEmployeeAccessMutation,
} from "@/hooks/use-api-queries";
import { useAuth } from "@/providers/auth-provider";
import { AdminModal } from "@/components/admin/admin-modal";
import type {
  EmployeeAccessProfileResponse,
  PermissionResourceItem,
} from "@/types/access";

const SCOPED_RESOURCE_KEYS = new Set([
  "projects",
  "tasks",
  "milestones",
  "attendance",
  "leave",
  "meetings",
  "support",
]);

export default function ManageEmployeePageAccessPage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params.id || "");
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const { data, isLoading, isError, error } = useEmployeeAccessProfileQuery(employeeId);
  const saveAccessMutation = useSaveEmployeeAccessMutation(employeeId);
  const resetAccessMutation = useResetEmployeeAccessMutation(employeeId);

  const profileData = data as EmployeeAccessProfileResponse | undefined;
  const employee = profileData?.employee;
  const resources = profileData?.resources || [];
  const serverPermissions = profileData?.permissions || [];
  const summary = profileData?.summary;

  // Local editable permission state: map resourceKey -> { allowedActions: Set<string>, scope }
  const [draftState, setDraftState] = useState<
    Record<string, { allowedActions: string[]; scope: "all" | "assigned" | "department" | "own" }>
  >({});
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "assigned" | "unassigned">("all");
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [confirmSaveModal, setConfirmSaveModal] = useState<{
    removedPagesCount: number;
    removedActionsCount: number;
  } | null>(null);
  const [confirmResetModal, setConfirmResetModal] = useState(false);

  // Sync server permissions into editable draft
  useEffect(() => {
    if (!profileData) return;
    const next: Record<
      string,
      { allowedActions: string[]; scope: "all" | "assigned" | "department" | "own" }
    > = {};
    for (const ep of serverPermissions) {
      if ((ep.allowedActions?.length || 0) > 0) {
        next[ep.resourceKey] = {
          allowedActions: [...ep.allowedActions].sort(),
          scope: ep.scope || "assigned",
        };
      }
    }
    setDraftState(next);
    setInitialSnapshot(JSON.stringify(next));
  }, [profileData, serverPermissions]);

  // Group resources dynamically by category
  const categories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const groups: Record<string, PermissionResourceItem[]> = {};

    for (const res of resources) {
      const assignedActions = draftState[res.resourceKey]?.allowedActions || [];
      const isAssigned = assignedActions.length > 0;

      if (filterMode === "assigned" && !isAssigned) continue;
      if (filterMode === "unassigned" && isAssigned) continue;

      if (q) {
        const matchesMeta =
          res.name.toLowerCase().includes(q) ||
          res.description.toLowerCase().includes(q) ||
          res.route.toLowerCase().includes(q) ||
          res.category.toLowerCase().includes(q) ||
          res.resourceKey.toLowerCase().includes(q) ||
          res.availableActions.some(
            (a) =>
              a.label.toLowerCase().includes(q) ||
              a.permissionKey.toLowerCase().includes(q)
          );
        if (!matchesMeta) continue;
      }

      if (!groups[res.category]) groups[res.category] = [];
      groups[res.category].push(res);
    }

    return groups;
  }, [resources, draftState, searchQuery, filterMode]);

  const delegableResources = useMemo(
    () => resources.filter((r) => !r.isSuperAdminOnly && r.isActive),
    [resources]
  );

  // Compute live summary & diff stats
  const stats = useMemo(() => {
    let assignedPages = 0;
    let totalAllowedActions = 0;
    let totalAvailableActions = 0;

    for (const r of delegableResources) {
      totalAvailableActions += r.availableActions.length;
      const sel = draftState[r.resourceKey]?.allowedActions || [];
      if (sel.length > 0) {
        assignedPages += 1;
        totalAllowedActions += sel.length;
      }
    }

    const serverMap: Record<string, string[]> = {};
    for (const ep of serverPermissions) {
      if ((ep.allowedActions?.length || 0) > 0) {
        serverMap[ep.resourceKey] = ep.allowedActions;
      }
    }

    let removedPagesCount = 0;
    let removedActionsCount = 0;
    let addedActionsCount = 0;

    for (const r of delegableResources) {
      const before = new Set(serverMap[r.resourceKey] || []);
      const after = new Set(draftState[r.resourceKey]?.allowedActions || []);
      if (before.size > 0 && after.size === 0) removedPagesCount += 1;
      for (const a of before) {
        if (!after.has(a)) removedActionsCount += 1;
      }
      for (const a of after) {
        if (!before.has(a)) addedActionsCount += 1;
      }
    }

    const hasUnsavedChanges = JSON.stringify(draftState) !== initialSnapshot;

    return {
      assignedPages,
      unassignedPages: delegableResources.length - assignedPages,
      totalAllowedActions,
      totalAvailableActions,
      removedPagesCount,
      removedActionsCount,
      addedActionsCount,
      hasUnsavedChanges,
    };
  }, [delegableResources, draftState, serverPermissions, initialSnapshot]);

  // Explicit toggle of a single action (no implicit inheritance!)
  const toggleAction = (resource: PermissionResourceItem, permissionKey: string) => {
    if (resource.isSuperAdminOnly) return;
    setDraftState((prev) => {
      const next = { ...prev };
      const current = next[resource.resourceKey] || {
        allowedActions: [],
        scope: "assigned" as const,
      };
      const exists = current.allowedActions.includes(permissionKey);
      const updatedActions = exists
        ? current.allowedActions.filter((k) => k !== permissionKey)
        : [...current.allowedActions, permissionKey].sort();

      if (updatedActions.length === 0) {
        delete next[resource.resourceKey];
      } else {
        next[resource.resourceKey] = {
          ...current,
          allowedActions: updatedActions,
        };
      }
      return next;
    });
  };

  // Explicit page-level toggle: enables ONLY requiredViewPermission when granting, or clears when revoking
  const togglePageAccess = (resource: PermissionResourceItem) => {
    if (resource.isSuperAdminOnly) return;
    setDraftState((prev) => {
      const next = { ...prev };
      const currentActions = next[resource.resourceKey]?.allowedActions || [];
      if (currentActions.length > 0) {
        delete next[resource.resourceKey];
      } else {
        next[resource.resourceKey] = {
          allowedActions: [resource.requiredViewPermission],
          scope: "assigned",
        };
      }
      return next;
    });
  };

  const setResourceScope = (
    resourceKey: string,
    scope: "all" | "assigned" | "department" | "own"
  ) => {
    setDraftState((prev) => {
      const current = prev[resourceKey];
      if (!current) return prev;
      return {
        ...prev,
        [resourceKey]: { ...current, scope },
      };
    });
  };

  const toggleCategorySelectAll = (catResources: PermissionResourceItem[]) => {
    const eligible = catResources.filter((r) => !r.isSuperAdminOnly);
    if (eligible.length === 0) return;

    const allHaveView = eligible.every(
      (r) => (draftState[r.resourceKey]?.allowedActions?.length || 0) > 0
    );

    setDraftState((prev) => {
      const next = { ...prev };
      for (const r of eligible) {
        if (allHaveView) {
          delete next[r.resourceKey];
        } else if (!next[r.resourceKey]) {
          next[r.resourceKey] = {
            allowedActions: [r.requiredViewPermission],
            scope: "assigned",
          };
        }
      }
      return next;
    });
  };

  const handleSelectAllEligiblePages = () => {
    setDraftState((prev) => {
      const next = { ...prev };
      for (const r of delegableResources) {
        if (!next[r.resourceKey]) {
          next[r.resourceKey] = {
            allowedActions: [r.requiredViewPermission],
            scope: "assigned",
          };
        }
      }
      return next;
    });
  };

  const handleDeselectAll = () => {
    setDraftState({});
  };

  const handleCancelChanges = () => {
    if (initialSnapshot) {
      setDraftState(JSON.parse(initialSnapshot));
      toast.info("Unsaved permission changes discarded.");
    }
  };

  const executeSave = async () => {
    const pagesPayload = Object.entries(draftState)
      .filter(([, cfg]) => cfg.allowedActions.length > 0)
      .map(([resourceKey, cfg]) => ({
        resourceKey,
        allowedActions: cfg.allowedActions,
        scope: cfg.scope,
      }));

    try {
      await saveAccessMutation.mutateAsync(pagesPayload);
      toast.success(
        `Saved permissions for ${employee?.name}. Changes took effect immediately across all sessions.`
      );
      setConfirmSaveModal(null);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to save employee permissions."
      );
    }
  };

  const handleSaveClick = () => {
    if (stats.removedPagesCount > 0 || stats.removedActionsCount >= 3) {
      setConfirmSaveModal({
        removedPagesCount: stats.removedPagesCount,
        removedActionsCount: stats.removedActionsCount,
      });
      return;
    }
    executeSave();
  };

  const handleConfirmReset = async () => {
    try {
      await resetAccessMutation.mutateAsync();
      setDraftState({});
      setConfirmResetModal(false);
      toast.success("Employee access reset to zero permissions immediately.");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to reset access.");
    }
  };

  const toggleAllCategoriesCollapsed = (collapse: boolean) => {
    const next: Record<string, boolean> = {};
    for (const cat of Object.keys(categories)) {
      next[cat] = collapse;
    }
    setCollapsedCategories(next);
  };

  if (!isSuperAdmin) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Super Admin Authorization Required
        </h1>
        <p className="text-sm text-slate-500">
          Only Super Administrators can configure employee page and action permissions.
        </p>
        <button
          onClick={() => router.push("/admin/employees")}
          className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
        >
          Back to Employees
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto py-20 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold">Loading dynamic permission registry...</p>
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Failed to Load Employee Permissions
        </h2>
        <p className="text-xs text-slate-500">
          {(error as any)?.response?.data?.message || (error as any)?.message}
        </p>
        <Link
          href="/admin/employees"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/admin/employees/${employee._id}`}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {employee.name}&apos;s Profile</span>
        </Link>
        <div className="text-xs font-mono text-slate-400">
          Dynamic Registry · {delegableResources.length} delegable modules · Rev #{summary?.revision || 1}
        </div>
      </div>

      {/* Header Banner */}
      <div className="bg-slate-900 text-white border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-blue-400 text-xs font-extrabold uppercase tracking-widest">
            <Key className="w-4 h-4" />
            <span>Dynamic Employee Access Control</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Manage Page Access: {employee.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            {employee.employeeId} · {employee.email} · {employee.designation} ({employee.department}).
            Granting View does not automatically grant Create, Edit, or Delete. Changes take effect immediately on save.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmResetModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to No Access</span>
          </button>

          {stats.hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleCancelChanges}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              Cancel Changes
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveClick}
            disabled={!stats.hasUnsavedChanges || saveAccessMutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-lg shadow-blue-600/30 disabled:opacity-40 cursor-pointer"
          >
            {saveAccessMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Left 3 cols: Dynamic Category & Module Configurator */}
        <div className="xl:col-span-3 space-y-5">
          {/* Search & Bulk Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pages, routes, or actions (e.g. recruitment, delete, invoices)..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "assigned", "unassigned"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFilterMode(mode)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                      filterMode === mode
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleAllCategoriesCollapsed(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllCategoriesCollapsed(true)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                >
                  Collapse All
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllEligiblePages}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold hover:bg-blue-100 cursor-pointer"
                >
                  Grant View to All Pages
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 cursor-pointer"
                >
                  Deselect All
                </button>
              </div>
            </div>
          </div>

          {/* Categories Accordion List */}
          {Object.keys(categories).length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-xs text-slate-500">
              No registered modules match your search/filter.
            </div>
          ) : (
            Object.entries(categories).map(([categoryName, catResources]) => {
              const isCollapsed = !!collapsedCategories[categoryName];
              const eligible = catResources.filter((r) => !r.isSuperAdminOnly);
              const assignedInCat = eligible.filter(
                (r) => (draftState[r.resourceKey]?.allowedActions?.length || 0) > 0
              ).length;
              const allCatSelected = eligible.length > 0 && assignedInCat === eligible.length;

              return (
                <div
                  key={categoryName}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm"
                >
                  {/* Category Header */}
                  <div
                    onClick={() =>
                      setCollapsedCategories((prev) => ({
                        ...prev,
                        [categoryName]: !isCollapsed,
                      }))
                    }
                    className="p-4 sm:px-6 bg-slate-50/80 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                      <div>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                          {categoryName}
                        </h2>
                        <p className="text-[11px] text-slate-500">
                          {eligible.length > 0
                            ? `${assignedInCat} of ${eligible.length} module(s) enabled`
                            : `${catResources.length} Super Admin protected module(s)`}
                        </p>
                      </div>
                    </div>

                    {eligible.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCategorySelectAll(catResources);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
                      >
                        {allCatSelected ? "Deselect Category" : "Select All in Category"}
                      </button>
                    )}
                  </div>

                  {/* Module Cards inside Category */}
                  {!isCollapsed && (
                    <div className="p-4 sm:p-6 space-y-4">
                      {catResources.map((res) => {
                        const selectedActions = draftState[res.resourceKey]?.allowedActions || [];
                        const currentScope = draftState[res.resourceKey]?.scope || "assigned";
                        const isPageEnabled = selectedActions.length > 0;
                        const hasView = selectedActions.includes(res.requiredViewPermission);

                        return (
                          <div
                            key={res.resourceKey}
                            className={`rounded-2xl border p-4 sm:p-5 transition-all space-y-4 ${
                              res.isSuperAdminOnly
                                ? "bg-slate-50/60 dark:bg-slate-950/30 border-slate-200/70 dark:border-slate-800/70 opacity-75"
                                : isPageEnabled
                                ? "bg-blue-50/40 dark:bg-blue-950/15 border-blue-300 dark:border-blue-800/70"
                                : "bg-white dark:bg-slate-950/50 border-slate-200 dark:border-slate-800"
                            }`}
                          >
                            {/* Module Header Row */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    {res.name}
                                  </h3>
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-500">
                                    {res.route}
                                  </span>
                                  {res.isSuperAdminOnly ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                      <Lock className="w-3 h-3" /> Super Admin Only
                                    </span>
                                  ) : isPageEnabled ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                      Access Granted ({selectedActions.length})
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                                      Restricted
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {res.description}
                                </p>
                              </div>

                              {!res.isSuperAdminOnly && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  {isPageEnabled && SCOPED_RESOURCE_KEYS.has(res.resourceKey) && (
                                    <select
                                      value={currentScope}
                                      onChange={(e) =>
                                        setResourceScope(res.resourceKey, e.target.value as any)
                                      }
                                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 outline-none"
                                      title="Record-level data scope"
                                    >
                                      <option value="assigned">Scope: Assigned / Own</option>
                                      <option value="all">Scope: Organization-Wide</option>
                                    </select>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => togglePageAccess(res)}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                      isPageEnabled
                                        ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                                        : "bg-blue-600 hover:bg-blue-500 text-white shadow-xs"
                                    }`}
                                  >
                                    {isPageEnabled ? (
                                      <span>Revoke Page</span>
                                    ) : (
                                      <>
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>Grant View Access</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>

                            {isPageEnabled && !hasView && (
                              <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                                Note: &ldquo;{res.requiredViewPermission}&rdquo; is currently unchecked — employee won&apos;t see this page in navigation until View permission is also granted.
                              </div>
                            )}

                            {/* Granular Actions Grid */}
                            {!res.isSuperAdminOnly && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                                {res.availableActions.map((act) => {
                                  const checked = selectedActions.includes(act.permissionKey);
                                  return (
                                    <button
                                      key={act.permissionKey}
                                      type="button"
                                      onClick={() => toggleAction(res, act.permissionKey)}
                                      className={`text-left p-3 rounded-xl border flex items-start gap-2.5 transition-all cursor-pointer ${
                                        checked
                                          ? "bg-blue-600/10 dark:bg-blue-600/20 border-blue-500/50 text-slate-900 dark:text-white"
                                          : "bg-slate-50/70 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                                      }`}
                                    >
                                      <div className="pt-0.5 shrink-0">
                                        {checked ? (
                                          <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                        ) : (
                                          <Square className="w-4 h-4 text-slate-400 dark:text-slate-600" />
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold flex items-center gap-1.5">
                                          <span className="truncate">{act.label}</span>
                                          {act.isSensitive && (
                                            <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                              SENSITIVE
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                                          {act.permissionKey}
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right Sticky Summary Panel */}
        <div className="xl:col-span-1 sticky top-6 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Permission Summary</span>
              </h2>
              {stats.hasUnsavedChanges && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  Unsaved
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50">
                <div className="text-xl font-extrabold text-blue-600 dark:text-blue-400">
                  {stats.assignedPages}
                </div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Assigned Pages</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xl font-extrabold text-slate-700 dark:text-slate-300">
                  {stats.unassignedPages}
                </div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Unassigned</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
                <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {stats.totalAllowedActions}
                </div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Allowed Actions</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-xl font-extrabold text-slate-500">
                  {stats.totalAvailableActions - stats.totalAllowedActions}
                </div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Restricted</div>
              </div>
            </div>

            {stats.hasUnsavedChanges && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-200">Pending Diff</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  +{stats.addedActionsCount} action(s) added
                </div>
                <div className="text-rose-600 dark:text-rose-400 font-semibold">
                  -{stats.removedActionsCount} action(s) removed
                </div>
              </div>
            )}

            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Active Assigned Modules
              </div>
              {Object.keys(draftState).length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No pages selected. Employee will have zero access.
                </p>
              ) : (
                delegableResources
                  .filter((r) => (draftState[r.resourceKey]?.allowedActions?.length || 0) > 0)
                  .map((r) => (
                    <div
                      key={r.resourceKey}
                      className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {r.name}
                      </span>
                      <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 shrink-0 ml-2">
                        {draftState[r.resourceKey].allowedActions.length} acts
                      </span>
                    </div>
                  ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-[10px] text-slate-400">
                Last saved:{" "}
                <strong className="text-slate-600 dark:text-slate-300">
                  {summary?.lastPermissionUpdate
                    ? new Date(summary.lastPermissionUpdate).toLocaleString()
                    : "Never"}
                </strong>
              </div>

              <button
                type="button"
                onClick={handleSaveClick}
                disabled={!stats.hasUnsavedChanges || saveAccessMutation.isPending}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                {saveAccessMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Save Permission Changes</span>
              </button>

              {stats.hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleCancelChanges}
                  className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                >
                  Cancel Changes
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Significant Removal */}
      {confirmSaveModal && (
        <AdminModal
          isOpen={Boolean(confirmSaveModal)}
          onClose={() => setConfirmSaveModal(null)}
          title="Confirm Access Removal"
        >
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-amber-800 dark:text-amber-200">
                  Removing Significant Employee Access
                </div>
                <p>
                  You are revoking <strong>{confirmSaveModal.removedPagesCount}</strong> page(s) and{" "}
                  <strong>{confirmSaveModal.removedActionsCount}</strong> action permission(s) from{" "}
                  <strong>{employee.name}</strong>. Revoked modules will stop working immediately across all open tabs and API endpoints.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSaveModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Review Again
              </button>
              <button
                type="button"
                onClick={executeSave}
                disabled={saveAccessMutation.isPending}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm & Apply Immediately
              </button>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Confirmation Modal for Reset to No Access */}
      {confirmResetModal && (
        <AdminModal
          isOpen={confirmResetModal}
          onClose={() => setConfirmResetModal(false)}
          title="Reset to No Access"
        >
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-800 dark:text-rose-200">
                  Revoke All Employee Module Access
                </div>
                <p>
                  This will remove every assigned page and action from <strong>{employee.name}</strong> immediately and log the action to the audit trail.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={resetAccessMutation.isPending}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Reset to Zero Access
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
