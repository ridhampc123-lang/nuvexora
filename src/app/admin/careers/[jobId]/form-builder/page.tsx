"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Link2,
  Loader2,
  Plus,
  Rocket,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  useJobFormBuilderQuery,
  usePublishJobFormMutation,
  useSaveJobFormDraftMutation,
  useUpdateRecruitmentJobLinkMutation,
} from "@/hooks/use-recruitment-queries";
import { getRecruitmentErrorMessage } from "@/lib/api/recruitment-api";
import { AdminModal } from "@/components/admin/admin-modal";
import { DynamicApplicationForm } from "@/components/recruitment/dynamic-application-form";
import {
  getPublicApplicationUrl,
  QRCodeShareCard,
} from "@/components/recruitment/qr-code-card";
import { JobStatusBadge } from "@/components/recruitment/status-badge";
import {
  FIELD_TYPE_META,
  PROFILE_SECTION_LABELS,
  type FormBuilderResponse,
  type FormFieldConfig,
  type FormFieldType,
  type JobStatus,
  type ProfileSection,
} from "@/types/recruitment";

const OPTION_SUPPORTED_TYPES: FormFieldType[] = [
  "single_choice",
  "multiple_choice",
  "dropdown",
  "experience_select",
];

function FormBuilderWorkspace({
  jobId,
  data,
}: {
  jobId: string;
  data: FormBuilderResponse;
}) {
  const saveDraftMutation = useSaveJobFormDraftMutation();
  const publishFormMutation = usePublishJobFormMutation();
  const updateLinkMutation = useUpdateRecruitmentJobLinkMutation();

  const initialFields = useMemo(
    () =>
      (data.draftForm?.fields || []).map((f, idx) => ({
        ...f,
        order: idx,
        options: f.options || [],
      })),
    [data.draftForm?.fields]
  );

  const [fields, setFields] = useState<FormFieldConfig[]>(initialFields);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    initialFields[0]?.fieldId || null
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const customIdCounterRef = useRef(1);

  // Modals
  const [showPreview, setShowPreview] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [copied, setCopied] = useState(false);

  // Link configuration state
  const job = data.job;
  const [linkStatus, setLinkStatus] = useState<JobStatus>(job.status);
  const [linkActive, setLinkActive] = useState<boolean>(job.linkActive ?? true);
  const [deadline, setDeadline] = useState<string>(
    job.applicationDeadline ? new Date(job.applicationDeadline).toISOString().slice(0, 10) : ""
  );
  const [linkExpiresAt, setLinkExpiresAt] = useState<string>(
    job.linkExpiresAt ? new Date(job.linkExpiresAt).toISOString().slice(0, 10) : ""
  );
  const [showPublicDesc, setShowPublicDesc] = useState<boolean>(
    job.showDescriptionOnPublicForm ?? true
  );

  const selectedField = useMemo(
    () => fields.find((f) => f.fieldId === selectedFieldId) || null,
    [fields, selectedFieldId]
  );

  const enabledCount = useMemo(
    () => fields.filter((f) => f.enabled !== false).length,
    [fields]
  );

  const updateFields = (updater: (prev: FormFieldConfig[]) => FormFieldConfig[]) => {
    setFields((prev) => updater(prev).map((f, idx) => ({ ...f, order: idx })));
    setHasUnsavedChanges(true);
  };

  const addCustomField = (type: FormFieldType) => {
    const meta = FIELD_TYPE_META.find((m) => m.type === type);
    const seq = customIdCounterRef.current++;
    let id = `custom_${type}_${seq}`;
    while (fields.some((f) => f.fieldId === id)) {
      id = `custom_${type}_${customIdCounterRef.current++}`;
    }

    const defaultOptions =
      type === "experience_select"
        ? ["Fresher (0 years)", "0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6+ Years"]
        : OPTION_SUPPORTED_TYPES.includes(type)
        ? ["Option 1", "Option 2"]
        : type === "yes_no"
        ? ["Yes", "No"]
        : [];

    const newField: FormFieldConfig = {
      fieldId: id,
      label: `New ${meta?.label || "Question"}`,
      description: "",
      placeholder: "",
      type,
      required: false,
      enabled: true,
      order: fields.length,
      section: type === "resume_upload" || type === "file_upload" ? "documents" : "job_specific",
      options: defaultOptions,
      validation:
        type === "resume_upload"
          ? { allowedFileTypes: [".pdf", ".doc", ".docx"], maxFileSizeMB: 10 }
          : type === "file_upload"
          ? { allowedFileTypes: [".pdf", ".doc", ".docx", ".png", ".jpg"], maxFileSizeMB: 10 }
          : undefined,
    };

    updateFields((prev) => [...prev, newField]);
    setSelectedFieldId(id);
  };

  const toggleStandardField = (std: Omit<FormFieldConfig, "order">) => {
    const existing = fields.find(
      (f) => f.fieldId === std.fieldId || (std.standardKey && f.standardKey === std.standardKey)
    );

    if (existing) {
      updateFields((prev) =>
        prev.map((f) =>
          f.fieldId === existing.fieldId ? { ...f, enabled: !f.enabled } : f
        )
      );
      setSelectedFieldId(existing.fieldId);
    } else {
      const added: FormFieldConfig = {
        ...std,
        enabled: true,
        order: fields.length,
        options: std.options ? [...std.options] : [],
      };
      updateFields((prev) => [...prev, added]);
      setSelectedFieldId(added.fieldId);
    }
  };

  const applyTemplate = (templateKey: string) => {
    const tpl = data.templates.find((t) => t.key === templateKey);
    if (!tpl) return;
    if (
      fields.length > 0 &&
      !confirm(
        `Replace current questions with the "${tpl.name}" starter template? You can still edit every question afterwards.`
      )
    ) {
      return;
    }
    const cloned = tpl.fields.map((f, idx) => ({
      ...f,
      order: idx,
      options: f.options ? [...f.options] : [],
    }));
    setFields(cloned);
    setSelectedFieldId(cloned[0]?.fieldId || null);
    setHasUnsavedChanges(true);
    toast.success(`Loaded "${tpl.name}" template`);
  };

  const moveField = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= fields.length) return;
    updateFields((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  const removeField = (fieldId: string) => {
    updateFields((prev) => prev.filter((f) => f.fieldId !== fieldId));
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(null);
    }
  };

  const updateSelectedField = (patch: Partial<FormFieldConfig>) => {
    if (!selectedFieldId) return;
    updateFields((prev) =>
      prev.map((f) => (f.fieldId === selectedFieldId ? { ...f, ...patch } : f))
    );
  };

  const handleSaveDraft = async () => {
    try {
      await saveDraftMutation.mutateAsync({ jobId, fields });
      setHasUnsavedChanges(false);
      toast.success("Application form draft saved");
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to save form draft"));
    }
  };

  const handlePublish = async () => {
    if (enabledCount === 0) {
      toast.error("Enable at least one question before publishing.");
      return;
    }
    try {
      const res = await publishFormMutation.mutateAsync({
        jobId,
        fields,
        activateJob: true,
      });
      setHasUnsavedChanges(false);
      toast.success(
        `Form v${res?.publishedForm?.version || ""} published! Public application link is live.`
      );
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to publish form"));
    }
  };

  const handleSaveLinkSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateLinkMutation.mutateAsync({
        jobId,
        status: linkStatus,
        linkActive,
        applicationDeadline: deadline || null,
        linkExpiresAt: linkExpiresAt || null,
        showDescriptionOnPublicForm: showPublicDesc,
      });
      toast.success("Public link settings updated");
      setShowLinkModal(false);
    } catch (err: unknown) {
      toast.error(getRecruitmentErrorMessage(err, "Failed to update link settings"));
    }
  };

  const handleCopyUrl = async () => {
    const url = getPublicApplicationUrl(job.applicationToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Public application link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const publicUrl = getPublicApplicationUrl(job.applicationToken);
  const pathname = usePathname();
  const recruitmentBasePath = pathname.startsWith("/employee/workspace/recruitment")
    ? "/employee/workspace/recruitment"
    : "/admin/careers";

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto pb-16">
      {/* Top Studio Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Link
            href={recruitmentBasePath}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors mt-0.5"
            title="Back to Recruitment Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Form Builder: {job.title}
              </h1>
              <JobStatusBadge status={job.status} />
              {job.publishedFormVersion > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-bold">
                  Published v{job.publishedFormVersion}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold">
                  Unpublished Draft
                </span>
              )}
              {hasUnsavedChanges && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job.department} • Only <strong>enabled</strong> questions ({enabledCount} of{" "}
              {fields.length}) will appear to candidates on{" "}
              <code className="font-mono text-blue-600 dark:text-blue-400">
                /careers/apply/{job.applicationToken}
              </code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`${recruitmentBasePath}/${job._id}/applications`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Candidates</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowLinkModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Link & QR</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Form</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saveDraftMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {saveDraftMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={publishFormMutation.isPending}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 disabled:opacity-50 cursor-pointer"
          >
            {publishFormMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Rocket className="w-3.5 h-3.5" />
            )}
            <span>Save & Publish Form</span>
          </button>
        </div>
      </div>

      {/* Quick Share Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-bold text-slate-700 dark:text-slate-300 shrink-0">
            Shareable URL:
          </span>
          <span className="font-mono text-slate-600 dark:text-slate-400 truncate">
            {publicUrl}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy Link"}</span>
          </button>
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Public Form</span>
          </a>
        </div>
      </div>

      {/* 3-Column Form Builder Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PALETTE */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Optional Role Presets</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Load a starting template or customize from scratch.
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {data.templates.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => applyTemplate(tpl.key)}
                  className="text-left px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-800 hover:border-blue-300 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {tpl.name}
                  </div>
                  <div className="text-[10px] text-slate-500 line-clamp-1">
                    {tpl.fields.length} fields
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Standard Candidate Fields
            </div>
            <p className="text-[11px] text-slate-500">
              Click to enable or disable predefined candidate profile fields for this job.
            </p>
            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {data.standardFields.map((std) => {
                const match = fields.find(
                  (f) =>
                    f.fieldId === std.fieldId ||
                    (std.standardKey && f.standardKey === std.standardKey)
                );
                const isActive = Boolean(match && match.enabled !== false);
                return (
                  <button
                    key={std.fieldId}
                    type="button"
                    onClick={() => toggleStandardField(std)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      isActive
                        ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-100 font-semibold"
                        : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <span className="truncate">{std.label}</span>
                    {isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Add Custom Question
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {FIELD_TYPE_META.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addCustomField(item.type)}
                  className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-800 hover:border-blue-300 text-left transition-colors cursor-pointer"
                  title={item.description}
                >
                  <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                    + {item.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER CANVAS */}
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Configured Questions ({fields.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                {enabledCount} enabled for candidates • Click any question to edit properties
              </p>
            </div>
          </div>

          {fields.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                No questions configured yet
              </p>
              <p className="text-xs text-slate-500">
                Enable standard fields or add custom questions from the left panel.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {fields.map((field, index) => {
                const isSelected = field.fieldId === selectedFieldId;
                const typeLabel =
                  FIELD_TYPE_META.find((m) => m.type === field.type)?.label || field.type;

                return (
                  <div
                    key={field.fieldId}
                    onClick={() => setSelectedFieldId(field.fieldId)}
                    className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                      isSelected
                        ? "bg-blue-50/50 dark:bg-blue-950/25 border-blue-500 ring-2 ring-blue-500/15"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    } ${field.enabled === false ? "opacity-55" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-slate-400">
                            #{index + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {field.label}
                          </span>
                          {field.required && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-[10px] font-bold">
                              Required
                            </span>
                          )}
                          {field.enabled === false && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                            {typeLabel}
                          </span>
                          <span>{PROFILE_SECTION_LABELS[field.section]}</span>
                          {field.options && field.options.length > 0 && (
                            <span>• {field.options.length} options</span>
                          )}
                        </div>
                        {field.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 pt-0.5">
                            {field.description}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveField(index, -1)}
                          disabled={index === 0}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(index, 1)}
                          disabled={index === fields.length - 1}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateFields((prev) =>
                              prev.map((f) =>
                                f.fieldId === field.fieldId ? { ...f, enabled: !f.enabled } : f
                              )
                            )
                          }
                          className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                            field.enabled === false ? "text-slate-400" : "text-emerald-600"
                          }`}
                          title={field.enabled === false ? "Enable field" : "Disable field"}
                        >
                          {field.enabled === false ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeField(field.fieldId)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 cursor-pointer"
                          title="Remove Question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT INSPECTOR */}
        <div className="lg:col-span-4 lg:sticky lg:top-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <SlidersHorizontal className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Question Settings
              </h3>
            </div>

            {!selectedField ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Select any question in the center list to configure its label, type, options, and validation rules.
              </p>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Question Title *
                  </label>
                  <input
                    type="text"
                    value={selectedField.label}
                    onChange={(e) => updateSelectedField({ label: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Question Type
                    </label>
                    <select
                      value={selectedField.type}
                      onChange={(e) => {
                        const newType = e.target.value as FormFieldType;
                        const patch: Partial<FormFieldConfig> = { type: newType };
                        if (
                          OPTION_SUPPORTED_TYPES.includes(newType) &&
                          (!selectedField.options || selectedField.options.length === 0)
                        ) {
                          patch.options =
                            newType === "experience_select"
                              ? ["Fresher (0 years)", "0 - 1 Year", "1 - 3 Years", "3 - 5 Years", "5+ Years"]
                              : ["Option 1", "Option 2"];
                        }
                        if (newType === "yes_no") {
                          patch.options = ["Yes", "No"];
                        }
                        updateSelectedField(patch);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                    >
                      {FIELD_TYPE_META.map((m) => (
                        <option key={m.type} value={m.type}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Profile Section
                    </label>
                    <select
                      value={selectedField.section}
                      onChange={(e) =>
                        updateSelectedField({ section: e.target.value as ProfileSection })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                    >
                      {(Object.keys(PROFILE_SECTION_LABELS) as ProfileSection[]).map((sec) => (
                        <option key={sec} value={sec}>
                          {PROFILE_SECTION_LABELS[sec]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Description / Help Text
                  </label>
                  <input
                    type="text"
                    value={selectedField.description || ""}
                    onChange={(e) => updateSelectedField({ description: e.target.value })}
                    placeholder="Optional guidance shown below the question"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                  />
                </div>

                {!["file_upload", "resume_upload", "yes_no", "single_choice", "multiple_choice"].includes(
                  selectedField.type
                ) && (
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Placeholder
                    </label>
                    <input
                      type="text"
                      value={selectedField.placeholder || ""}
                      onChange={(e) => updateSelectedField({ placeholder: e.target.value })}
                      placeholder="e.g., Enter your answer..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <div className="flex items-center gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedField.required}
                      onChange={(e) => updateSelectedField({ required: e.target.checked })}
                      className="accent-blue-600 rounded"
                    />
                    <span>Required</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedField.enabled !== false}
                      onChange={(e) => updateSelectedField({ enabled: e.target.checked })}
                      className="accent-blue-600 rounded"
                    />
                    <span>Enabled on Public Form</span>
                  </label>
                </div>

                {OPTION_SUPPORTED_TYPES.includes(selectedField.type) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Answer Options
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedField({
                            options: [
                              ...(selectedField.options || []),
                              `Option ${(selectedField.options?.length || 0) + 1}`,
                            ],
                          })
                        }
                        className="text-blue-600 hover:underline font-bold cursor-pointer"
                      >
                        + Add Option
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {(selectedField.options || []).map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...(selectedField.options || [])];
                              next[idx] = e.target.value;
                              updateSelectedField({ options: next });
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none focus:border-blue-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (selectedField.options || []).filter((_, i) => i !== idx);
                              updateSelectedField({ options: next });
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {["short_text", "long_text"].includes(selectedField.type) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Min Length</label>
                      <input
                        type="number"
                        min={0}
                        value={selectedField.validation?.minLength ?? ""}
                        onChange={(e) =>
                          updateSelectedField({
                            validation: {
                              ...selectedField.validation,
                              minLength: e.target.value ? Number(e.target.value) : undefined,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Max Length</label>
                      <input
                        type="number"
                        min={1}
                        value={selectedField.validation?.maxLength ?? ""}
                        onChange={(e) =>
                          updateSelectedField({
                            validation: {
                              ...selectedField.validation,
                              maxLength: e.target.value ? Number(e.target.value) : undefined,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                      />
                    </div>
                  </div>
                )}

                {selectedField.type === "number" && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Min Value</label>
                      <input
                        type="number"
                        value={selectedField.validation?.min ?? ""}
                        onChange={(e) =>
                          updateSelectedField({
                            validation: {
                              ...selectedField.validation,
                              min: e.target.value !== "" ? Number(e.target.value) : undefined,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">Max Value</label>
                      <input
                        type="number"
                        value={selectedField.validation?.max ?? ""}
                        onChange={(e) =>
                          updateSelectedField({
                            validation: {
                              ...selectedField.validation,
                              max: e.target.value !== "" ? Number(e.target.value) : undefined,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                      />
                    </div>
                  </div>
                )}

                {(selectedField.type === "file_upload" ||
                  selectedField.type === "resume_upload") && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">
                        Max File Size (MB, up to 15MB)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={selectedField.validation?.maxFileSizeMB ?? 10}
                        onChange={(e) =>
                          updateSelectedField({
                            validation: {
                              ...selectedField.validation,
                              maxFileSizeMB: Math.min(Math.max(Number(e.target.value) || 10, 1), 15),
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Candidate Form Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Candidate Form Preview: {job.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Showing {enabledCount} enabled question(s) in exact candidate display order
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6" data-lenis-prevent>
              {showPublicDesc && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    {job.department} • {job.location} ({job.workArrangement})
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {job.description}
                  </p>
                </div>
              )}
              <DynamicApplicationForm
                fields={fields}
                jobTitle={job.title}
                mode="preview"
              />
            </div>
          </div>
        </div>
      )}

      {/* Link & QR Settings Modal */}
      <AdminModal
        isOpen={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        title="Application Link & QR Settings"
      >
        <div className="space-y-6">
          <QRCodeShareCard
            applicationToken={job.applicationToken}
            jobTitle={job.title}
          />

          <form
            onSubmit={handleSaveLinkSettings}
            className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Job Status
                </label>
                <select
                  value={linkStatus}
                  onChange={(e) => setLinkStatus(e.target.value as JobStatus)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={linkActive}
                    onChange={(e) => setLinkActive(e.target.checked)}
                    className="accent-blue-600 rounded"
                  />
                  <span>Public Application Link Active</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Application Deadline (Optional)
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Link Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={linkExpiresAt}
                  onChange={(e) => setLinkExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showPublicDesc}
                onChange={(e) => setShowPublicDesc(e.target.checked)}
                className="accent-blue-600 rounded"
              />
              <span>Show job description & requirements on public application page</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateLinkMutation.isPending}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
              >
                {updateLinkMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Link Settings</span>
              </button>
            </div>
          </form>
        </div>
      </AdminModal>
    </div>
  );
}

export default function ApplicationFormBuilderPage() {
  const params = useParams();
  const jobId = String(params.jobId || "");
  const { data, isLoading, error } = useJobFormBuilderQuery(jobId);

  if (isLoading) {
    return (
      <div className="p-16 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
        <p className="text-sm font-semibold">Loading Form Builder...</p>
      </div>
    );
  }

  if (error || !data?.job) {
    return (
      <div className="p-12 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Job Position Not Found</h2>
        <Link href="/admin/careers" className="text-sm text-blue-600 hover:underline">
          Back to Recruitment Dashboard
        </Link>
      </div>
    );
  }

  return (
    <FormBuilderWorkspace
      key={`${data.job._id}:${data.draftForm?.updatedAt || data.job.updatedAt}`}
      jobId={jobId}
      data={data}
    />
  );
}
