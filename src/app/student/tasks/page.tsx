"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import {
  CheckSquare,
  Upload,
  FileText,
  Download,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  History,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";

const STATUS_TABS = [
  "all",
  "Assigned",
  "In Progress",
  "Submitted",
  "Under Review",
  "Revision Required",
  "Resubmitted",
  "Approved",
  "Overdue",
];

export default function StudentTasksPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comments, setComments] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["student-tasks", statusFilter],
    queryFn: () => studentApi.getTasks(statusFilter),
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["student-task-detail", selectedId],
    queryFn: () => studentApi.getTaskDetail(selectedId!),
    enabled: !!selectedId,
  });

  const inProgressMutation = useMutation({
    mutationFn: studentApi.markTaskInProgress,
    onSuccess: () => {
      toast.success("Task marked In Progress");
      queryClient.invalidateQueries({ queryKey: ["student-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["student-task-detail", selectedId] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to update status"),
  });

  const submitMutation = useMutation({
    mutationFn: ({ id, fd }: { id: string; fd: FormData }) => studentApi.submitAssignment(id, fd),
    onSuccess: () => {
      toast.success("Assignment submitted successfully!");
      setComments("");
      setFiles(null);
      queryClient.invalidateQueries({ queryKey: ["student-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["student-task-detail", selectedId] });
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Submission failed"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    const fd = new FormData();
    fd.append("comments", comments);
    if (files) {
      Array.from(files).forEach((f) => fd.append("files", f));
    }
    submitMutation.mutate({ id: selectedId, fd });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Tasks &amp; Assignments</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          View instructions, download reference materials, submit work, and track evaluations.
        </p>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              statusFilter === tab
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {tab === "all" ? "All Tasks" : tab}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Task List */}
        <div className="lg:col-span-5 space-y-3">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : tasks.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              No tasks found for this filter.
            </div>
          ) : (
            tasks.map((a: any) => (
              <button
                key={a._id}
                onClick={() => setSelectedId(a._id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selectedId === a._id
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-500"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    {a.taskId?.title || "Untitled Task"}
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {a.status}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Due {new Date(a.dueDate).toLocaleDateString()}
                  </span>
                  <span className="font-semibold">Max {a.taskId?.maxMarks || 100} pts</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Task Detail & Submission */}
        <div className="lg:col-span-7">
          {!selectedId ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
              Select a task from the list to view instructions and submit your work.
            </div>
          ) : detailLoading || !detail ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    Priority: {detail.assignment.taskId?.priority} • Status: {detail.assignment.status}
                  </span>
                  <h2 className="text-xl font-extrabold mt-1">
                    {detail.assignment.taskId?.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Deadline: {new Date(detail.assignment.dueDate).toLocaleString()} • Max Marks:{" "}
                    {detail.assignment.taskId?.maxMarks}
                  </p>
                </div>

                {["Assigned", "Overdue"].includes(detail.assignment.status) && (
                  <button
                    onClick={() => inProgressMutation.mutate(detail.assignment._id)}
                    disabled={inProgressMutation.isPending}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Mark In Progress
                  </button>
                )}
              </div>

              {detail.assignment.taskId?.description && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Description
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {detail.assignment.taskId.description}
                  </p>
                </div>
              )}

              {detail.assignment.taskId?.instructions && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Detailed Instructions
                  </h3>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-sm whitespace-pre-wrap">
                    {detail.assignment.taskId.instructions}
                  </div>
                </div>
              )}

              {detail.assignment.taskId?.evaluationCriteria && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Evaluation Criteria
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {detail.assignment.taskId.evaluationCriteria}
                  </p>
                </div>
              )}

              {detail.assignment.taskId?.referenceDocuments?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Reference Materials
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {detail.assignment.taskId.referenceDocuments.map((doc: any) => (
                      <a
                        key={doc.fileId}
                        href={studentApi.getTaskFileDownloadUrl(
                          doc.fileId,
                          detail.assignment._id,
                          "reference"
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-600" />
                        <span>{doc.originalName}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Submission Form */}
              {detail.assignment.status !== "Approved" && (
                <form
                  onSubmit={handleSubmit}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4"
                >
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Upload className="w-4 h-4 text-blue-600" />
                    {detail.assignment.status === "Revision Required"
                      ? "Resubmit Assignment"
                      : "Submit Assignment"}
                  </h3>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Upload Files (PDF, DOCX, PPTX, ZIP, Images, Source Code)
                    </label>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => setFiles(e.target.files)}
                      className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Submission Comments</label>
                    <textarea
                      rows={3}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Add notes, repository link, or explanation for your mentor..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitMutation.isPending}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    {submitMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {detail.assignment.status === "Revision Required"
                        ? "Submit Revision"
                        : "Submit Work"}
                    </span>
                  </button>
                </form>
              )}

              {/* Feedback History */}
              {detail.feedbackHistory?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Evaluation &amp; Feedback
                  </h3>
                  {detail.feedbackHistory.map((fb: any) => (
                    <div
                      key={fb._id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold capitalize">
                          {fb.action.replace("_", " ")} • {fb.reviewerName}
                        </span>
                        {typeof fb.marks === "number" && (
                          <span className="text-xs font-extrabold text-blue-600">
                            {fb.marks} / {fb.maxMarks}
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1">{fb.remarks}</p>
                      {fb.improvementSuggestions && (
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                          Suggestion: {fb.improvementSuggestions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Submission Version History */}
              {detail.submissions?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    Submission History ({detail.submissions.length})
                  </h3>
                  {detail.submissions.map((sub: any) => (
                    <div
                      key={sub._id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold">
                          Version {sub.version} ({sub.statusAtSubmission})
                        </span>
                        <span className="text-slate-400">
                          {new Date(sub.submittedAt).toLocaleString()}
                        </span>
                      </div>
                      {sub.comments && <p className="text-xs text-slate-600 dark:text-slate-300">{sub.comments}</p>}
                      {sub.files?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {sub.files.map((f: any) => (
                            <a
                              key={f.fileId}
                              href={studentApi.getTaskFileDownloadUrl(
                                f.fileId,
                                detail.assignment._id,
                                "submission"
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-slate-200"
                            >
                              <FileText className="w-3 h-3 text-blue-600" />
                              {f.originalName}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
