"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { usePermissions } from "@/providers/access-provider";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  MessageSquarePlus,
  Send,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  ExpandPreviewButton,
  ResumePreviewModal,
  ResumePreviewViewer,
  type PreviewableFileInfo,
} from "@/components/recruitment/resume-preview";
import {
  useAddApplicationNoteMutation,
  useApplicationDetailsQuery,
  useDeleteApplicationNoteMutation,
  useDeleteCandidateApplicationMutation,
  useUpdateApplicationStatusMutation,
} from "@/hooks/use-recruitment-queries";
import {
  downloadCandidateAttachment,
  getRecruitmentErrorMessage,
} from "@/lib/api/recruitment-api";
import { ApplicationStatusBadge } from "@/components/recruitment/status-badge";
import {
  APPLICATION_STATUS_LIST,
  PROFILE_SECTION_LABELS,
  type ApplicationAnswer,
  type ApplicationNoteItem,
  type ApplicationStatus,
  type ApplicationStatusHistoryItem,
  type JobApplicationItem,
  type ProfileSection,
} from "@/types/recruitment";

const SECTION_ORDER: ProfileSection[] = [
  "personal",
  "contact",
  "education",
  "experience",
  "skills",
  "job_specific",
  "links",
  "documents",
];

export default function CandidateProfilePage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const recruitmentBasePath = pathname.startsWith("/employee/workspace/recruitment")
    ? "/employee/workspace/recruitment"
    : "/admin/careers";
  const { hasPermission } = usePermissions();
  const canChangeStatus = hasPermission("recruitment.change_candidate_status");
  const canDownloadResume = hasPermission("recruitment.download_resumes");
  const canDeleteApp = hasPermission("recruitment.delete");
  const jobId = String(params.jobId || "");
  const applicationId = String(params.applicationId || "");

  const { data, isLoading, error } = useApplicationDetailsQuery(applicationId);
  const updateStatusMutation = useUpdateApplicationStatusMutation(jobId);
  const addNoteMutation = useAddApplicationNoteMutation();
  const deleteNoteMutation = useDeleteApplicationNoteMutation();
  const deleteAppMutation = useDeleteCandidateApplicationMutation(jobId);

  const [statusReason, setStatusReason] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [previewModalFile, setPreviewModalFile] = useState<PreviewableFileInfo | null>(null);
  const [selectedInlineFileId, setSelectedInlineFileId] = useState<string | null>(null);

  const application: JobApplicationItem | undefined = data?.application;
  const job = data?.job;
  const statusHistory: ApplicationStatusHistoryItem[] = data?.statusHistory || [];
  const notes: ApplicationNoteItem[] = data?.notes || [];

  const groupedSections = useMemo(() => {
    if (!application?.answers) return [];
    const map = new Map<ProfileSection, ApplicationAnswer[]>();
    for (const ans of application.answers) {
      const sec: ProfileSection = ans.section || "job_specific";
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec)!.push(ans);
    }

    return SECTION_ORDER.filter((sec) => map.has(sec)).map((sec) => ({
      section: sec,
      title: PROFILE_SECTION_LABELS[sec],
      items: map.get(sec)!,
    }));
  }, [application]);

  const handleStatusUpdate = async (newStatus: ApplicationStatus) => {
    try {
      await updateStatusMutation.mutateAsync({
        applicationId,
        status: newStatus,
        reason: statusReason.trim(),
      });
      setStatusReason("");
      toast.success(`Application marked as ${newStatus}`);
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to update status"));
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    try {
      await addNoteMutation.mutateAsync({ applicationId, note: noteInput.trim() });
      setNoteInput("");
      toast.success("Internal note saved");
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to save note"));
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteNoteMutation.mutateAsync({ applicationId, noteId });
      toast.success("Note removed");
    } catch {
      toast.error("Failed to delete note");
    }
  };

  const handleDownloadFile = async (fileId: string, originalName: string) => {
    try {
      await downloadCandidateAttachment(applicationId, fileId, originalName);
      toast.success(`Downloading ${originalName}`);
    } catch {
      toast.error("Failed to download document");
    }
  };

  const handleDeleteApplication = async () => {
    if (
      !confirm(
        "Permanently delete this candidate application, uploaded files, notes, and status history?"
      )
    ) {
      return;
    }
    try {
      await deleteAppMutation.mutateAsync(applicationId);
      toast.success("Application deleted");
      router.push(`${recruitmentBasePath}/${jobId}/applications`);
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to delete application"));
    }
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
        <p className="text-sm font-semibold">Loading candidate profile...</p>
      </div>
    );
  }

  if (error || !application) {
    return (
      <div className="p-12 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Candidate Application Not Found
        </h2>
        <Link
          href={`${recruitmentBasePath}/${jobId}/applications`}
          className="text-sm text-blue-600 hover:underline"
        >
          Back to Candidate List
        </Link>
      </div>
    );
  }

  const attachments = application.attachments || [];
  const primaryResume =
    application.resumeFile || attachments.find((a) => a.isResume) || attachments[0];
  const activeInlineFile: PreviewableFileInfo | null =
    (selectedInlineFileId
      ? attachments.find((a) => a.fileId === selectedInlineFileId)
      : null) ||
    primaryResume ||
    null;

  const renderAnswerValue = (ans: ApplicationAnswer) => {
    if (ans.type === "file_upload" || ans.type === "resume_upload") {
      const att = attachments.find((a) => a.fieldId === ans.fieldId);
      if (att) {
        return (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewModalFile(att)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadFile(att.fileId, att.originalName)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {att.originalName} ({(att.sizeBytes / 1024).toFixed(1)} KB)
              </span>
            </button>
          </div>
        );
      }
    }

    if (ans.type === "url" && typeof ans.value === "string" && ans.value.startsWith("http")) {
      return (
        <a
          href={ans.value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-semibold break-all"
        >
          <span>{ans.value}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      );
    }

    if (Array.isArray(ans.value)) {
      return ans.value.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {ans.value.map((v, i) => (
            <span
              key={i}
              className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold"
            >
              {String(v)}
            </span>
          ))}
        </div>
      ) : (
        <span className="text-slate-400">—</span>
      );
    }

    if (ans.value === undefined || ans.value === null || ans.value === "") {
      return <span className="text-slate-400">—</span>;
    }

    return <span className="whitespace-pre-wrap break-words">{String(ans.value)}</span>;
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Profile Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Link
            href={`${recruitmentBasePath}/${jobId}/applications`}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 mt-0.5"
            title="Back to Position Applications"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {application.candidateInformation?.fullName || "Candidate Profile"}
              </h1>
              <ApplicationStatusBadge status={application.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                {application.applicationReference}
              </span>
              <span>Applied for: {job?.title || "Position"}</span>
              <span>Form v{application.formVersion}</span>
              <span>Submitted: {new Date(application.submittedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {primaryResume && canDownloadResume && (
            <>
              <button
                type="button"
                onClick={() => setPreviewModalFile(primaryResume)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Resume</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadFile(primaryResume.fileId, primaryResume.originalName)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Resume</span>
              </button>
            </>
          )}

          {canChangeStatus && (
            <>
              <button
                type="button"
                onClick={() => handleStatusUpdate("Shortlisted")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Shortlist</span>
              </button>

              <button
                type="button"
                onClick={() => handleStatusUpdate("Hired")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Hired</span>
              </button>

              <button
                type="button"
                onClick={() => handleStatusUpdate("Rejected")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
            </>
          )}

          {canDeleteApp && (
            <button
              type="button"
              onClick={handleDeleteApplication}
              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-800 cursor-pointer"
              title="Delete Application"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Dynamic Candidate Answers Organized by Section */}
        <div className="lg:col-span-8 space-y-5">
          {groupedSections.map((group) => (
            <section
              key={group.section}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4"
            >
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                {group.title}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {group.items.map((ans) => (
                  <div
                    key={ans.fieldId}
                    className={
                      ans.type === "long_text" ? "sm:col-span-2 space-y-1" : "space-y-1"
                    }
                  >
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {ans.label}
                    </div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {renderAnswerValue(ans)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {/* Inline Resume Preview Section */}
          {activeInlineFile && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    Resume Preview
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeInlineFile.originalName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {attachments.length > 1 && (
                    <select
                      value={activeInlineFile.fileId}
                      onChange={(e) => setSelectedInlineFileId(e.target.value)}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold outline-none"
                    >
                      {attachments.map((att) => (
                        <option key={att.fileId} value={att.fileId}>
                          {att.fieldLabel}: {att.originalName}
                        </option>
                      ))}
                    </select>
                  )}
                  <ExpandPreviewButton onClick={() => setPreviewModalFile(activeInlineFile)} />
                </div>
              </div>

              <ResumePreviewViewer
                applicationId={applicationId}
                file={activeInlineFile}
                heightClassName="h-[580px]"
              />
            </section>
          )}

          {/* All Attachments Section */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Resume & Attachments ({attachments.length})
            </h2>
            {attachments.length === 0 ? (
              <p className="text-xs text-slate-500">No files were uploaded with this application.</p>
            ) : (
              <div className="space-y-2.5">
                {attachments.map((att) => (
                  <div
                    key={att.fileId}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {att.originalName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {att.fieldLabel} • {(att.sizeBytes / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewModalFile(att)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      {canDownloadResume && (
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(att.fileId, att.originalName)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Application Metadata */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-3 text-xs">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Application Information
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-slate-500">Reference Number</div>
                <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {application.applicationReference}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Form Version</div>
                <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                  v{application.formVersion} ({application.answers?.length || 0} answers)
                </div>
              </div>
              <div>
                <div className="text-slate-500">Submitted At</div>
                <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {new Date(application.submittedAt).toLocaleString()}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Status Management, Private Notes, Status History */}
        <div className="lg:col-span-4 space-y-5">
          {/* Status Workflow Card */}
          {canChangeStatus && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Update Application Status
            </h3>
            <input
              type="text"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Optional status change note/reason..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none focus:border-blue-500"
            />
            <div className="grid grid-cols-2 gap-1.5">
              {APPLICATION_STATUS_LIST.map((st) => {
                const isCurrent = application.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={updateStatusMutation.isPending}
                    onClick={() => handleStatusUpdate(st)}
                    className={`px-3 py-2 rounded-xl border text-left font-bold transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-400"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </section>
          )}

          {/* Private Internal Admin Notes */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-blue-600" />
                <span>Internal Admin Notes</span>
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                <Lock className="w-2.5 h-2.5" /> Private
              </span>
            </div>

            {canChangeStatus && (
            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Write internal interview feedback or evaluation notes..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={addNoteMutation.isPending || !noteInput.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Add Private Note</span>
              </button>
            </form>
            )}

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="text-slate-400 text-center py-3">No internal notes added yet.</p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n._id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {n.adminName}
                      </span>
                      <div className="flex items-center gap-2 text-slate-400">
                        <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n._id)}
                          className="text-rose-500 hover:text-rose-600 cursor-pointer"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {n.note}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Application Status History */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-4 h-4 text-blue-600" />
              <span>Status History</span>
            </h3>

            <div className="space-y-3 max-h-72 overflow-y-auto">
              {statusHistory.length === 0 ? (
                <p className="text-slate-400">No status changes recorded.</p>
              ) : (
                statusHistory.map((h) => (
                  <div
                    key={h._id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1"
                  >
                    <div className="font-bold text-slate-900 dark:text-white">
                      {h.previousStatus ? `${h.previousStatus} → ${h.newStatus}` : h.newStatus}
                    </div>
                    {h.reason && <p className="text-slate-600 dark:text-slate-400">{h.reason}</p>}
                    <div className="text-[10px] text-slate-400 flex items-center justify-between pt-0.5">
                      <span>By {h.changedByName}</span>
                      <span>{new Date(h.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <ResumePreviewModal
        isOpen={Boolean(previewModalFile)}
        onClose={() => setPreviewModalFile(null)}
        applicationId={applicationId}
        candidateName={application.candidateInformation?.fullName || "Candidate"}
        file={previewModalFile}
      />
    </div>
  );
}
