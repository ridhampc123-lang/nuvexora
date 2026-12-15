"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { usePermissions } from "@/providers/access-provider";
import {
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Link2,
  Loader2,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import { getRecruitmentErrorMessage } from "@/lib/api/recruitment-api";
import {
  useCreateRecruitmentJobMutation,
  useDeleteRecruitmentJobMutation,
  useRecruitmentJobsQuery,
  useUpdateRecruitmentJobLinkMutation,
  useUpdateRecruitmentJobMutation,
} from "@/hooks/use-recruitment-queries";
import { AdminModal } from "@/components/admin/admin-modal";
import { JobPositionModal } from "@/components/recruitment/job-position-modal";
import { JobStatusBadge } from "@/components/recruitment/status-badge";
import {
  getPublicApplicationUrl,
  QRCodeShareCard,
} from "@/components/recruitment/qr-code-card";
import type { JobPositionItem, JobStatus } from "@/types/recruitment";

export default function RecruitmentDashboardPage() {
  const router = useRouter();
  const pathname = usePathname();
  const recruitmentBasePath = pathname.startsWith("/employee/workspace/recruitment")
    ? "/employee/workspace/recruitment"
    : "/admin/careers";
  const { hasPermission, hasAnyPermission } = usePermissions();
  const canCreate = hasPermission("recruitment.create");
  const canEdit = hasPermission("recruitment.edit");
  const canDelete = hasPermission("recruitment.delete");
  const canManageForms = hasPermission("recruitment.manage_forms");
  const canManageLinks = hasPermission("recruitment.manage_links");
  const canManageApps = hasAnyPermission("recruitment.manage_applications", "recruitment.view");

  const { data: jobs = [], isLoading, refetch, isFetching } = useRecruitmentJobsQuery();
  const createJobMutation = useCreateRecruitmentJobMutation();
  const updateJobMutation = useUpdateRecruitmentJobMutation();
  const updateLinkMutation = useUpdateRecruitmentJobLinkMutation();
  const deleteJobMutation = useDeleteRecruitmentJobMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | JobStatus>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPositionItem | null>(null);
  const [viewingJob, setViewingJob] = useState<JobPositionItem | null>(null);
  const [shareJob, setShareJob] = useState<JobPositionItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobPositionItem | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesStatus = statusFilter === "all" || job.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.department.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.applicationToken.toLowerCase().includes(q)
      );
    });
  }, [jobs, searchQuery, statusFilter]);

  const totals = useMemo(() => {
    return jobs.reduce(
      (acc, job) => {
        acc.positions += 1;
        if (job.status === "active" && job.linkActive && job.hasPublishedForm) {
          acc.activeLinks += 1;
        }
        acc.applications += job.stats?.total || 0;
        acc.pending += job.stats?.pending || 0;
        acc.shortlisted += job.stats?.shortlisted || 0;
        acc.hired += job.stats?.hired || 0;
        return acc;
      },
      { positions: 0, activeLinks: 0, applications: 0, pending: 0, shortlisted: 0, hired: 0 }
    );
  }, [jobs]);

  const handleCopyLink = async (job: JobPositionItem) => {
    const url = getPublicApplicationUrl(job.applicationToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(job._id);
      toast.success(`Copied application link for ${job.title}`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Failed to copy link to clipboard");
    }
  };

  const handleSaveJob = async (payload: Record<string, unknown>) => {
    if (editingJob) {
      await updateJobMutation.mutateAsync({ jobId: editingJob._id, ...payload });
      toast.success("Job position updated");
      setIsJobModalOpen(false);
      setEditingJob(null);
    } else {
      const created = await createJobMutation.mutateAsync(payload);
      toast.success("Job position created! Configure & publish its application form next.");
      setIsJobModalOpen(false);
      if (created?._id && canManageForms) {
        router.push(`${recruitmentBasePath}/${created._id}/form-builder`);
      }
    }
  };

  const handleToggleActive = async (job: JobPositionItem) => {
    const nextActive = !(job.status === "active" && job.linkActive);
    try {
      await updateLinkMutation.mutateAsync({
        jobId: job._id,
        status: nextActive ? "active" : "paused",
        linkActive: nextActive,
      });
      toast.success(
        nextActive
          ? `${job.title} is now active and accepting applications`
          : `${job.title} has been paused`
      );
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to update job status"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const appCount = deleteTarget.stats?.total || 0;
    if (appCount > 0 && deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      toast.error('Please type "DELETE" to confirm removing this job and its candidate records.');
      return;
    }

    try {
      await deleteJobMutation.mutateAsync({
        jobId: deleteTarget._id,
        confirm: appCount > 0,
      });
      toast.success(`Deleted position "${deleteTarget.title}"`);
      setDeleteTarget(null);
      setDeleteConfirmText("");
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to delete job position"));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-14">
      {/* Top Executive Recruitment Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800 text-[11px] font-bold uppercase tracking-wider">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Recruitment & Candidate Pipeline</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Recruitment Management Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
            Create job positions, customize independent application forms for each role, share unique public links, and manage candidates per position.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingJob(null);
                setIsJobModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Job Position</span>
            </button>
          )}
        </div>
      </div>

      {/* Real Database KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Job Positions
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totals.positions}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Active Links
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {totals.activeLinks}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Applications
          </div>
          <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">
            {totals.applications}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Pending Review
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
            {totals.pending}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Shortlisted
          </div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {totals.shortlisted}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Hired
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
            {totals.hired}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by job title, department, location, or token..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "active", "draft", "paused", "closed"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                statusFilter === st
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Position Cards / Rows */}
      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-16 text-center text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
          <p className="text-sm font-semibold">Loading recruitment positions from database...</p>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-14 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
            <Briefcase className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {jobs.length === 0 ? "No Job Positions Created Yet" : "No Matching Positions"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {jobs.length === 0
                ? "Create your first job position to build a custom application form and generate a unique shareable recruitment link."
                : "Adjust your search or status filter to view other positions."}
            </p>
          </div>
          {jobs.length === 0 && canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingJob(null);
                setIsJobModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Job Position</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job) => {
            const stats = job.stats || {
              total: 0,
              pending: 0,
              shortlisted: 0,
              rejected: 0,
              hired: 0,
            };
            const isPubliclyLive =
              job.status === "active" && job.linkActive && Boolean(job.hasPublishedForm);
            const publicUrl = getPublicApplicationUrl(job.applicationToken);

            return (
              <div
                key={job._id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-5"
              >
                {/* Card Header */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`${recruitmentBasePath}/${job._id}/applications`}
                        className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        {job.title}
                      </Link>
                      <JobStatusBadge status={job.status} />
                      {job.hasPublishedForm ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Form v{job.publishedFormVersion} ({job.enabledFieldsCount || 0} fields)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          Form Unpublished
                        </span>
                      )}
                      {!job.linkActive && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          Link Paused
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {job.department}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {job.location} ({job.workArrangement})
                      </span>
                      <span>{job.employmentType}</span>
                      <span>Exp: {job.experienceRequirement}</span>
                      <span>
                        Created:{" "}
                        {new Date(job.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      {job.applicationDeadline && (
                        <span>
                          Deadline:{" "}
                          {new Date(job.applicationDeadline).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Unique Application Link Bar */}
                  <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 shrink-0 max-w-full">
                    <div className="flex items-center gap-1.5 px-2 min-w-0">
                      <Link2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isPubliclyLive ? "text-emerald-600" : "text-slate-400"
                        }`}
                      />
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate max-w-[220px] sm:max-w-[280px]">
                        /careers/apply/{job.applicationToken}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyLink(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      {copiedId === job._id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === job._id ? "Copied" : "Copy Link"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShareJob(job)}
                      className="p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="QR Code & Share"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </button>

                    {isPubliclyLive && (
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                        title="Open Public Application Page"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Real Candidate Funnel Counts */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <Link
                    href={`${recruitmentBasePath}/${job._id}/applications`}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 hover:border-blue-400 transition-colors"
                  >
                    <div className="text-[11px] font-semibold text-slate-500">Total Received</div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {stats.total}
                    </div>
                  </Link>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">Pending</div>
                    <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {stats.pending}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">Shortlisted</div>
                    <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                      {stats.shortlisted}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">Rejected</div>
                    <div className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">
                      {stats.rejected}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">Hired</div>
                    <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {stats.hired}
                    </div>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {canManageApps && (
                      <Link
                        href={`${recruitmentBasePath}/${job._id}/applications`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>View Applications ({stats.total})</span>
                      </Link>
                    )}

                    {canManageForms && (
                      <Link
                        href={`${recruitmentBasePath}/${job._id}/form-builder`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        <span>Configure Application Form</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => setViewingJob(job)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Job</span>
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingJob(job);
                          setIsJobModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Job</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {(canManageLinks || canEdit) && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(job)}
                        disabled={updateLinkMutation.isPending}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          job.status === "active" && job.linkActive
                            ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                            : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                        }`}
                      >
                        {job.status === "active" && job.linkActive ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(job);
                          setDeleteConfirmText("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-950 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Job Modal */}
      <JobPositionModal
        isOpen={isJobModalOpen}
        onClose={() => {
          setIsJobModalOpen(false);
          setEditingJob(null);
        }}
        editingJob={editingJob}
        isSubmitting={createJobMutation.isPending || updateJobMutation.isPending}
        onSubmit={handleSaveJob}
      />

      {/* View Job Modal */}
      {viewingJob && (
        <AdminModal
          isOpen={Boolean(viewingJob)}
          onClose={() => setViewingJob(null)}
          title={viewingJob.title}
        >
          <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <JobStatusBadge status={viewingJob.status} />
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                {viewingJob.department}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                {viewingJob.employmentType} • {viewingJob.workArrangement}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                {viewingJob.location}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Experience</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {viewingJob.experienceRequirement}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Openings</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {viewingJob.openingsCount || 1}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Compensation</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {viewingJob.salaryRange || "Not specified"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Deadline</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {viewingJob.applicationDeadline
                    ? new Date(viewingJob.applicationDeadline).toLocaleDateString()
                    : "Open until filled"}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 dark:text-white mb-1">Job Description</h4>
              <p className="whitespace-pre-wrap leading-relaxed">{viewingJob.description}</p>
            </div>

            {viewingJob.responsibilities?.length > 0 && (
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">Responsibilities</h4>
                <ul className="list-disc pl-5 space-y-1">
                  {viewingJob.responsibilities.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {viewingJob.requiredSkills?.length > 0 && (
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1.5">Required Skills</h4>
                <div className="flex flex-wrap gap-1.5">
                  {viewingJob.requiredSkills.map((s, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {viewingJob.qualifications?.length > 0 && (
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1">Qualifications</h4>
                <ul className="list-disc pl-5 space-y-1">
                  {viewingJob.qualifications.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </AdminModal>
      )}

      {/* Share / QR Modal */}
      {shareJob && (
        <AdminModal
          isOpen={Boolean(shareJob)}
          onClose={() => setShareJob(null)}
          title={`Share Link: ${shareJob.title}`}
        >
          <div className="space-y-4">
            {!shareJob.hasPublishedForm && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 font-semibold">
                Note: This position&apos;s application form is not published yet. Publish it in the Form Builder before sharing this link with candidates.
              </div>
            )}
            <QRCodeShareCard
              applicationToken={shareJob.applicationToken}
              jobTitle={shareJob.title}
            />
          </div>
        </AdminModal>
      )}

      {/* Safeguarded Delete Modal */}
      {deleteTarget && (
        <AdminModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => {
            setDeleteTarget(null);
            setDeleteConfirmText("");
          }}
          title="Delete Job Position"
        >
          <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-800 dark:text-rose-200">
                  Permanent Deletion Warning
                </div>
                <p>
                  You are about to permanently delete <strong>{deleteTarget.title}</strong>, its custom application form versions, and its shareable public link.
                </p>
                {(deleteTarget.stats?.total || 0) > 0 && (
                  <p className="font-bold text-rose-700 dark:text-rose-300">
                    This position currently has {deleteTarget.stats?.total} candidate application(s) and stored resumes that will also be permanently erased.
                  </p>
                )}
              </div>
            </div>

            {(deleteTarget.stats?.total || 0) > 0 && (
              <div>
                <label className="block font-bold mb-1">
                  Type <code className="font-mono text-rose-600">DELETE</code> to confirm:
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 outline-none focus:border-rose-500 font-mono"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteJobMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                {deleteJobMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
