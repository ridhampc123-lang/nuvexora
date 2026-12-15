"use client";

import React, { useState } from "react";
import { AdminModal } from "@/components/admin/admin-modal";
import { getRecruitmentErrorMessage } from "@/lib/api/recruitment-api";
import type {
  EmploymentType,
  JobPositionItem,
  JobStatus,
  WorkArrangement,
} from "@/types/recruitment";
import { Loader2, ShieldCheck } from "lucide-react";

interface JobPositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingJob: JobPositionItem | null;
  isSubmitting: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}

const toDateInput = (val?: string | null): string => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

function JobPositionFormBody({
  editingJob,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  editingJob: JobPositionItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [form, setForm] = useState(() =>
    editingJob
      ? {
          title: editingJob.title || "",
          department: editingJob.department || "Engineering",
          location: editingJob.location || "Remote",
          employmentType: (editingJob.employmentType || "Full-Time") as EmploymentType,
          workArrangement: (editingJob.workArrangement || "Hybrid") as WorkArrangement,
          experienceRequirement: editingJob.experienceRequirement || "1 - 3 Years",
          salaryRange: editingJob.salaryRange || "",
          openingsCount: editingJob.openingsCount || 1,
          applicationDeadline: toDateInput(editingJob.applicationDeadline),
          linkExpiresAt: toDateInput(editingJob.linkExpiresAt),
          status: (editingJob.status || "draft") as JobStatus,
          linkActive: editingJob.linkActive ?? true,
          showDescriptionOnPublicForm: editingJob.showDescriptionOnPublicForm ?? true,
          description: editingJob.description || "",
          responsibilitiesText: (editingJob.responsibilities || []).join("\n"),
          skillsText: (editingJob.requiredSkills || []).join(", "),
          qualificationsText: (editingJob.qualifications || []).join("\n"),
          templateKey: "standard",
        }
      : {
          title: "",
          department: "Engineering",
          location: "Bengaluru, India",
          employmentType: "Full-Time" as EmploymentType,
          workArrangement: "Hybrid" as WorkArrangement,
          experienceRequirement: "1 - 3 Years",
          salaryRange: "",
          openingsCount: 1,
          applicationDeadline: "",
          linkExpiresAt: "",
          status: "draft" as JobStatus,
          linkActive: true,
          showDescriptionOnPublicForm: true,
          description: "",
          responsibilitiesText: "",
          skillsText: "",
          qualificationsText: "",
          templateKey: "standard",
        }
  );
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.title.trim() || form.title.trim().length < 2) {
      setError("Job title must be at least 2 characters.");
      return;
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      setError("Job description must be at least 10 characters.");
      return;
    }

    const responsibilities = form.responsibilitiesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const requiredSkills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const qualifications = form.qualificationsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await onSubmit({
        title: form.title.trim(),
        department: form.department.trim(),
        location: form.location.trim(),
        employmentType: form.employmentType,
        workArrangement: form.workArrangement,
        experienceRequirement: form.experienceRequirement.trim(),
        salaryRange: form.salaryRange.trim(),
        openingsCount: Number(form.openingsCount) || 1,
        applicationDeadline: form.applicationDeadline || null,
        linkExpiresAt: form.linkExpiresAt || null,
        status: form.status,
        linkActive: form.linkActive,
        showDescriptionOnPublicForm: form.showDescriptionOnPublicForm,
        description: form.description.trim(),
        responsibilities,
        requiredSkills,
        requirements: requiredSkills,
        qualifications,
        ...(editingJob ? {} : { templateKey: form.templateKey }),
      });
    } catch (err: unknown) {
      setError(getRecruitmentErrorMessage(err, "Failed to save job position"));
    }
  };

  const inputCls =
    "w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500";
  const labelCls =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {editingJob && (
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-start gap-2 text-[11px] text-blue-800 dark:text-blue-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
          <span>
            Permanent link preserved: editing the job title will not change or break the existing shareable token (
            <code className="font-mono font-bold">{editingJob.applicationToken}</code>).
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={labelCls}>Job Title *</label>
          <input
            type="text"
            required
            placeholder="e.g., Full Stack Developer"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Department *</label>
          <input
            type="text"
            required
            placeholder="e.g., Engineering, Sales, Design"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className={labelCls}>Employment Type</label>
          <select
            value={form.employmentType}
            onChange={(e) => setForm({ ...form, employmentType: e.target.value as EmploymentType })}
            className={inputCls}
          >
            <option value="Full-Time">Full-Time</option>
            <option value="Part-Time">Part-Time</option>
            <option value="Contract">Contract</option>
            <option value="Internship">Internship</option>
            <option value="Freelance">Freelance</option>
          </select>
        </div>

        <div>
          <label className={labelCls}>Work Arrangement</label>
          <select
            value={form.workArrangement}
            onChange={(e) => setForm({ ...form, workArrangement: e.target.value as WorkArrangement })}
            className={inputCls}
          >
            <option value="On-Site">On-Site</option>
            <option value="Hybrid">Hybrid</option>
            <option value="Remote">Remote</option>
          </select>
        </div>

        <div>
          <label className={labelCls}>Job Location *</label>
          <input
            type="text"
            required
            placeholder="e.g., Bengaluru / Remote"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className={labelCls}>Experience Requirement</label>
          <input
            type="text"
            placeholder="e.g., 2 - 4 Years"
            value={form.experienceRequirement}
            onChange={(e) => setForm({ ...form, experienceRequirement: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Openings (Optional)</label>
          <input
            type="number"
            min={1}
            max={500}
            value={form.openingsCount}
            onChange={(e) => setForm({ ...form, openingsCount: parseInt(e.target.value, 10) || 1 })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Job Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
            className={inputCls}
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={labelCls}>Application Deadline (Optional)</label>
          <input
            type="date"
            value={form.applicationDeadline}
            onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Compensation / Salary Range (Optional)</label>
          <input
            type="text"
            placeholder="e.g., ₹8L - ₹14L LPA"
            value={form.salaryRange}
            onChange={(e) => setForm({ ...form, salaryRange: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      {!editingJob && (
        <div>
          <label className={labelCls}>Starting Application Form Template</label>
          <select
            value={form.templateKey}
            onChange={(e) => setForm({ ...form, templateKey: e.target.value })}
            className={inputCls}
          >
            <option value="standard">Essential Core Fields (Name, Email, Phone, Location, Experience, Resume)</option>
            <option value="blank">Blank Form (Start from scratch)</option>
            <option value="bde">Business Development Executive Preset (Editable)</option>
            <option value="fullstack">Full Stack Developer Preset (Editable)</option>
            <option value="uiux">UI/UX Designer Preset (Editable)</option>
          </select>
          <p className="text-[11px] text-slate-400 mt-1">
            You can fully customize, add, remove, or reorder every question in the Form Builder next.
          </p>
        </div>
      )}

      <div>
        <label className={labelCls}>Job Description *</label>
        <textarea
          required
          rows={3}
          placeholder="Describe the role, mission, and team context..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Responsibilities (One per line)</label>
        <textarea
          rows={3}
          placeholder={"Architect scalable REST APIs\nCollaborate with product & design teams"}
          value={form.responsibilitiesText}
          onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })}
          className={inputCls}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={labelCls}>Required Skills (Comma-separated)</label>
          <input
            type="text"
            placeholder="React, Node.js, TypeScript, MongoDB"
            value={form.skillsText}
            onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Qualifications (One per line)</label>
          <input
            type="text"
            placeholder="B.Tech / B.E. in CS or equivalent experience"
            value={form.qualificationsText}
            onChange={(e) => setForm({ ...form, qualificationsText: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showDescriptionOnPublicForm}
            onChange={(e) => setForm({ ...form, showDescriptionOnPublicForm: e.target.checked })}
            className="accent-blue-600 rounded"
          />
          <span>Show public job description on application page</span>
        </label>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.linkActive}
            onChange={(e) => setForm({ ...form, linkActive: e.target.checked })}
            className="accent-blue-600 rounded"
          />
          <span>Public link enabled</span>
        </label>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{editingJob ? "Save Job Changes" : "Create Job Position"}</span>
        </button>
      </div>
    </form>
  );
}

export function JobPositionModal({
  isOpen,
  onClose,
  editingJob,
  isSubmitting,
  onSubmit,
}: JobPositionModalProps) {
  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={editingJob ? `Edit Job Position: ${editingJob.title}` : "Create New Job Position"}
    >
      {isOpen && (
        <JobPositionFormBody
          key={editingJob?._id || "new"}
          editingJob={editingJob}
          isSubmitting={isSubmitting}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </AdminModal>
  );
}
