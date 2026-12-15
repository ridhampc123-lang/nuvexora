"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { toast } from "sonner";
import { usePermissions } from "@/providers/access-provider";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Mail,
  Phone,
  Search,
  Settings2,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import {
  useDeleteCandidateApplicationMutation,
  useJobApplicationsQuery,
  useUpdateApplicationStatusMutation,
} from "@/hooks/use-recruitment-queries";
import {
  downloadCandidateAttachment,
  getRecruitmentErrorMessage,
} from "@/lib/api/recruitment-api";
import { JobStatusBadge } from "@/components/recruitment/status-badge";
import { getPublicApplicationUrl } from "@/components/recruitment/qr-code-card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AdminModal } from "@/components/admin/admin-modal";
import {
  ResumePreviewModal,
  type PreviewableFileInfo,
} from "@/components/recruitment/resume-preview";
import {
  APPLICATION_STATUS_LIST,
  type ApplicationStatus,
  type JobApplicationItem,
} from "@/types/recruitment";

export default function PositionApplicationsPage() {
  const params = useParams();
  const pathname = usePathname();
  const recruitmentBasePath = pathname.startsWith("/employee/workspace/recruitment")
    ? "/employee/workspace/recruitment"
    : "/admin/careers";
  const { hasPermission } = usePermissions();
  const canChangeStatus = hasPermission("recruitment.change_candidate_status");
  const canDownloadResume = hasPermission("recruitment.download_resumes");
  const canDeleteApp = hasPermission("recruitment.delete");
  const canManageForms = hasPermission("recruitment.manage_forms");
  const jobId = String(params.jobId || "");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("submittedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JobApplicationItem | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    applicationId: string;
    candidateName: string;
    file: PreviewableFileInfo;
  } | null>(null);

  const { data, isLoading, isFetching } = useJobApplicationsQuery(jobId, {
    search,
    status: statusFilter,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    sortBy,
    sortOrder,
    page,
    limit: 25,
  });

  const updateStatusMutation = useUpdateApplicationStatusMutation(jobId);
  const deleteAppMutation = useDeleteCandidateApplicationMutation(jobId);

  const job = data?.job;
  const stats = data?.stats || {};
  const adaptiveSchema = data?.adaptiveSchema || {};
  const applications: JobApplicationItem[] = data?.applications || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleStatusChange = async (applicationId: string, newStatus: ApplicationStatus) => {
    try {
      await updateStatusMutation.mutateAsync({ applicationId, status: newStatus });
      toast.success(`Candidate status updated to ${newStatus}`);
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to update status"));
    }
  };

  const handlePreviewResume = (app: JobApplicationItem) => {
    const resume =
      app.resumeFile || app.attachments?.find((a) => a.isResume) || app.attachments?.[0];
    if (!resume) {
      toast.error("No resume or attachment uploaded by this candidate.");
      return;
    }
    setPreviewTarget({
      applicationId: app._id,
      candidateName: app.candidateInformation?.fullName || "Candidate",
      file: resume,
    });
  };

  const handleDownloadResume = async (app: JobApplicationItem) => {
    const resume = app.resumeFile || app.attachments?.find((a) => a.isResume) || app.attachments?.[0];
    if (!resume) {
      toast.error("No resume or attachment uploaded by this candidate.");
      return;
    }
    try {
      await downloadCandidateAttachment(app._id, resume.fileId, resume.originalName);
      toast.success(`Downloading ${resume.originalName}`);
    } catch {
      toast.error("Failed to download candidate file");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAppMutation.mutateAsync(deleteTarget._id);
      toast.success("Candidate application deleted");
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to delete application"));
    }
  };

  const handleCopyUrl = async () => {
    if (!job?.applicationToken) return;
    const url = getPublicApplicationUrl(job.applicationToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Application link copied");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const getAnswerDisplay = (app: JobApplicationItem, fieldId: string) => {
    const found = app.answers?.find((a) => a.fieldId === fieldId);
    if (!found || found.value === undefined || found.value === null || found.value === "") {
      return "—";
    }
    return Array.isArray(found.value) ? found.value.join(", ") : String(found.value);
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
        <p className="text-sm font-semibold">Loading position applications...</p>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-12 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Job Position Not Found</h2>
        <Link href="/admin/careers" className="text-sm text-blue-600 hover:underline">
          Return to Recruitment Dashboard
        </Link>
      </div>
    );
  }

  const publicUrl = getPublicApplicationUrl(job.applicationToken);
  const customCols: Array<{ fieldId: string; label: string }> =
    adaptiveSchema.customPreviewFields || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Position Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Link
            href={recruitmentBasePath}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 mt-0.5"
            title="Back to Recruitment Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                {job.title} — Candidates
              </h1>
              <JobStatusBadge status={job.status} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job.department} • {job.location} ({job.workArrangement}) • Showing applications exclusively for this role
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? "Copied Link" : "Copy Apply Link"}</span>
          </button>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Form</span>
          </a>
          {canManageForms && (
            <Link
              href={`${recruitmentBasePath}/${jobId}/form-builder`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Configure Form</span>
            </Link>
          )}
        </div>
      </div>

      {/* Position-Wise Real Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
            {stats.total || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Pending (New/Review)</div>
          <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
            {stats.pending || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Shortlisted</div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
            {stats.Shortlisted || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Interview</div>
          <div className="text-2xl font-extrabold text-purple-600 dark:text-purple-400 mt-0.5">
            {stats["Interview Scheduled"] || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Rejected</div>
          <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">
            {stats.Rejected || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase text-slate-500">Hired</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {stats.Hired || 0}
          </div>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, phone, ref, or answers..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
        >
          <option value="all">All Statuses</option>
          {APPLICATION_STATUS_LIST.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          title="Applied From Date"
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
        />

        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          title="Applied To Date"
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
        />

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [sb, so] = e.target.value.split(":");
            setSortBy(sb);
            setSortOrder((so as "asc" | "desc") || "desc");
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
        >
          <option value="submittedAt:desc">Newest First</option>
          <option value="submittedAt:asc">Oldest First</option>
          <option value="name:asc">Name (A-Z)</option>
          <option value="name:desc">Name (Z-A)</option>
          <option value="status:asc">Status (A-Z)</option>
        </select>
      </div>

      {/* Candidate Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Candidate</th>
                <th className="px-5 py-3.5">Contact</th>
                {adaptiveSchema.hasQualification !== false && (
                  <th className="px-5 py-3.5">Qualification</th>
                )}
                {adaptiveSchema.hasExperience !== false && (
                  <th className="px-5 py-3.5">Experience</th>
                )}
                {customCols.map((col) => (
                  <th key={col.fieldId} className="px-5 py-3.5">
                    {col.label}
                  </th>
                ))}
                <th className="px-5 py-3.5">Applied On</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
              {applications.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-16 text-center text-slate-500 space-y-2"
                  >
                    <Users className="w-10 h-10 text-slate-300 mx-auto" />
                    <div className="font-bold text-slate-700 dark:text-slate-300">
                      No candidate applications found
                    </div>
                    <p className="text-xs text-slate-400">
                      Share your unique job application link to start receiving candidates for {job.title}.
                    </p>
                  </td>
                </tr>
              ) : (
                applications.map((app) => {
                  const hasAttachment = Boolean(
                    app.resumeFile || (app.attachments && app.attachments.length > 0)
                  );
                  return (
                    <tr
                      key={app._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`${recruitmentBasePath}/${jobId}/applications/${app._id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 block"
                        >
                          {app.candidateInformation?.fullName || "Candidate"}
                        </Link>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {app.applicationReference} • v{app.formVersion}
                        </div>
                      </td>

                      <td className="px-5 py-4 space-y-0.5">
                        {app.candidateInformation?.email && (
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{app.candidateInformation.email}</span>
                          </div>
                        )}
                        {app.candidateInformation?.phone && (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{app.candidateInformation.phone}</span>
                          </div>
                        )}
                      </td>

                      {adaptiveSchema.hasQualification !== false && (
                        <td className="px-5 py-4 font-medium">
                          {app.candidateInformation?.qualification || "—"}
                        </td>
                      )}

                      {adaptiveSchema.hasExperience !== false && (
                        <td className="px-5 py-4 font-medium">
                          {app.candidateInformation?.experience || "—"}
                        </td>
                      )}

                      {customCols.map((col) => (
                        <td key={col.fieldId} className="px-5 py-4 max-w-[180px] truncate">
                          {getAnswerDisplay(app, col.fieldId)}
                        </td>
                      ))}

                      <td className="px-5 py-4 whitespace-nowrap text-slate-500">
                        {new Date(app.submittedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(app._id, e.target.value as ApplicationStatus)
                          }
                          disabled={updateStatusMutation.isPending || !canChangeStatus}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {APPLICATION_STATUS_LIST.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`${recruitmentBasePath}/${jobId}/applications/${app._id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 font-bold"
                            title="View Complete Profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </Link>

                          {hasAttachment && canDownloadResume && (
                            <>
                              <button
                                type="button"
                                onClick={() => handlePreviewResume(app)}
                                className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 cursor-pointer"
                                title="Preview Resume (No Download)"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadResume(app)}
                                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 cursor-pointer"
                                title="Download Resume"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {canChangeStatus && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(app._id, "Shortlisted")}
                                className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100 cursor-pointer"
                                title="Shortlist Candidate"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleStatusChange(app._id, "Rejected")}
                                className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Reject Candidate"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleStatusChange(app._id, "Hired")}
                                className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                                title="Mark as Hired"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {canDeleteApp && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(app)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="Delete Application"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {applications.length} of {pagination.total} candidate(s)
            {isFetching && " • Updating..."}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <AdminModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Delete Candidate Application"
        >
          <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <p>
              Are you sure you want to permanently delete the application from{" "}
              <strong>{deleteTarget.candidateInformation?.fullName}</strong> (
              <code className="font-mono">{deleteTarget.applicationReference}</code>)? All uploaded
              attachments, internal notes, and status history will be removed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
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
                disabled={deleteAppMutation.isPending}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
              >
                {deleteAppMutation.isPending ? "Deleting..." : "Delete Application"}
              </button>
            </div>
          </div>
        </AdminModal>
      )}
      <ResumePreviewModal
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        applicationId={previewTarget?.applicationId || ""}
        candidateName={previewTarget?.candidateName || "Candidate"}
        file={previewTarget?.file || null}
      />
    </div>
  );
}
