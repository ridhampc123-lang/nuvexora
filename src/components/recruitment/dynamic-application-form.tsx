"use client";

import React, { useMemo, useState } from "react";
import type { FormFieldConfig } from "@/types/recruitment";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Send,
  Upload,
  X,
} from "lucide-react";

interface DynamicApplicationFormProps {
  fields: FormFieldConfig[];
  jobTitle: string;
  mode?: "live" | "preview";
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit?: (
    answers: Record<string, string | string[]>,
    filesByFieldId: Record<string, File>
  ) => Promise<void> | void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d\s().-]{7,25}$/;

export function DynamicApplicationForm({
  fields,
  jobTitle,
  mode = "live",
  isSubmitting = false,
  serverError = null,
  onSubmit,
}: DynamicApplicationFormProps) {
  const enabledFields = useMemo(
    () => [...fields].filter((f) => f.enabled !== false).sort((a, b) => a.order - b.order),
    [fields]
  );

  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [filesByFieldId, setFilesByFieldId] = useState<Record<string, File>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<"edit" | "review">("edit");

  const setAnswer = (fieldId: string, val: string | string[]) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
    if (fieldErrors[fieldId]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const toggleMultiChoice = (fieldId: string, option: string) => {
    const current: string[] = Array.isArray(answers[fieldId]) ? answers[fieldId] : [];
    const updated = current.includes(option)
      ? current.filter((o) => o !== option)
      : [...current, option];
    setAnswer(fieldId, updated);
  };

  const handleFilePick = (field: FormFieldConfig, file: File | null) => {
    if (!file) {
      setFilesByFieldId((prev) => {
        const next = { ...prev };
        delete next[field.fieldId];
        return next;
      });
      return;
    }

    const ext = `.${(file.name.split(".").pop() || "").toLowerCase()}`;
    const defaultExts =
      field.type === "resume_upload"
        ? [".pdf", ".doc", ".docx"]
        : [".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg", ".webp", ".txt"];

    const allowedExts =
      field.validation?.allowedFileTypes && field.validation.allowedFileTypes.length > 0
        ? field.validation.allowedFileTypes.map((t) =>
            t.startsWith(".") ? t.toLowerCase() : `.${t.toLowerCase()}`
          )
        : defaultExts;

    if (!allowedExts.includes(ext)) {
      setFieldErrors((prev) => ({
        ...prev,
        [field.fieldId]: `Unsupported file format "${ext}". Allowed: ${allowedExts.join(", ")}`,
      }));
      return;
    }

    const maxMB = Math.min(Math.max(field.validation?.maxFileSizeMB || 10, 1), 15);
    if (file.size > maxMB * 1024 * 1024) {
      setFieldErrors((prev) => ({
        ...prev,
        [field.fieldId]: `File exceeds the maximum size of ${maxMB}MB.`,
      }));
      return;
    }

    setFilesByFieldId((prev) => ({ ...prev, [field.fieldId]: file }));
    if (fieldErrors[field.fieldId]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field.fieldId];
        return next;
      });
    }
  };

  const validateAll = (): boolean => {
    const errors: Record<string, string> = {};

    for (const field of enabledFields) {
      if (field.type === "file_upload" || field.type === "resume_upload") {
        const picked = filesByFieldId[field.fieldId];
        if (field.required && !picked) {
          errors[field.fieldId] = `${field.label} is required.`;
        }
        continue;
      }

      if (field.type === "multiple_choice") {
        const arr = Array.isArray(answers[field.fieldId]) ? answers[field.fieldId] : [];
        if (field.required && arr.length === 0) {
          errors[field.fieldId] = `Please select at least one option.`;
        }
        continue;
      }

      const raw = answers[field.fieldId];
      const str = raw === undefined || raw === null ? "" : String(raw).trim();

      if (field.required && !str) {
        errors[field.fieldId] = `${field.label} is required.`;
        continue;
      }

      if (!str) continue;

      if (field.type === "email" && !EMAIL_RE.test(str)) {
        errors[field.fieldId] = "Please enter a valid email address.";
      } else if (field.type === "phone") {
        const digits = str.replace(/\D/g, "");
        if (!PHONE_RE.test(str) || digits.length < 7 || digits.length > 15) {
          errors[field.fieldId] = "Please enter a valid phone number.";
        }
      } else if (field.type === "number") {
        const num = Number(str);
        if (Number.isNaN(num)) {
          errors[field.fieldId] = "Please enter a valid number.";
        } else {
          if (field.validation?.min !== undefined && num < field.validation.min) {
            errors[field.fieldId] = `Value must be at least ${field.validation.min}.`;
          }
          if (field.validation?.max !== undefined && num > field.validation.max) {
            errors[field.fieldId] = `Value must be at most ${field.validation.max}.`;
          }
        }
      } else if (field.type === "url") {
        try {
          const u = new URL(str);
          if (u.protocol !== "http:" && u.protocol !== "https:") {
            errors[field.fieldId] = "URL must start with http:// or https://";
          }
        } catch {
          errors[field.fieldId] = "Please enter a valid URL (e.g., https://example.com).";
        }
      }

      if (!errors[field.fieldId]) {
        if (field.validation?.minLength && str.length < field.validation.minLength) {
          errors[field.fieldId] = `Minimum ${field.validation.minLength} characters required.`;
        } else if (field.validation?.maxLength && str.length > field.validation.maxLength) {
          errors[field.fieldId] = `Maximum ${field.validation.maxLength} characters allowed.`;
        } else if (field.validation?.pattern) {
          try {
            const re = new RegExp(field.validation.pattern);
            if (!re.test(str)) {
              errors[field.fieldId] = "Input does not match the required format.";
            }
          } catch {}
        }
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstId = Object.keys(errors)[0];
      const el = document.getElementById(`field-wrapper-${firstId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  };

  const handleReviewClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "preview") {
      validateAll();
      return;
    }
    if (validateAll()) {
      setStep("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleConfirmSubmit = async () => {
    if (!onSubmit || mode === "preview") return;
    await onSubmit(answers, filesByFieldId);
  };

  if (enabledFields.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500">
        No enabled questions are configured on this form yet.
      </div>
    );
  }

  if (step === "review" && mode === "live") {
    return (
      <div className="space-y-6">
        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 flex items-start gap-3">
          <ClipboardCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Review Your Application
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Please verify all your responses for <strong>{jobTitle}</strong> before final submission.
            </p>
          </div>
        </div>

        {serverError && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900/80 overflow-hidden">
          {enabledFields.map((field) => {
            const isFile = field.type === "file_upload" || field.type === "resume_upload";
            const file = filesByFieldId[field.fieldId];
            const val = answers[field.fieldId];
            const displayVal = isFile
              ? file
                ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
                : "Not uploaded"
              : Array.isArray(val)
              ? val.length > 0
                ? val.join(", ")
                : "—"
              : val !== undefined && val !== ""
              ? String(val)
              : "—";

            return (
              <div key={field.fieldId} className="p-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                <div className="sm:w-1/3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {field.label}
                  {field.required && <span className="text-rose-500 ml-1">*</span>}
                </div>
                <div className="sm:w-2/3 text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words">
                  {displayVal}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => setStep("edit")}
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Edit Answers</span>
          </button>

          <button
            type="button"
            onClick={handleConfirmSubmit}
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-md shadow-blue-600/20 transition-all disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Submitting Application...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Confirm & Submit Application</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleReviewClick} noValidate className="space-y-6">
      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      {enabledFields.map((field) => {
        const errorMsg = fieldErrors[field.fieldId];
        const value = answers[field.fieldId];
        const pickedFile = filesByFieldId[field.fieldId];

        const baseInputCls = `w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none transition-all ${
          errorMsg
            ? "border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            : "border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
        }`;

        return (
          <div
            key={field.fieldId}
            id={`field-wrapper-${field.fieldId}`}
            className="space-y-1.5"
          >
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-100">
              {field.label}
              {field.required && <span className="text-rose-500 ml-1">*</span>}
            </label>

            {field.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {field.description}
              </p>
            )}

            {/* Short text / Email / Phone / URL / Number / Date */}
            {["short_text", "email", "phone", "url", "number", "date"].includes(field.type) && (
              <input
                type={
                  field.type === "short_text"
                    ? "text"
                    : field.type === "phone"
                    ? "tel"
                    : field.type
                }
                value={value ?? ""}
                placeholder={field.placeholder || ""}
                onChange={(e) => setAnswer(field.fieldId, e.target.value)}
                className={baseInputCls}
              />
            )}

            {/* Long text */}
            {field.type === "long_text" && (
              <textarea
                rows={4}
                value={value ?? ""}
                placeholder={field.placeholder || ""}
                onChange={(e) => setAnswer(field.fieldId, e.target.value)}
                className={baseInputCls}
              />
            )}

            {/* Dropdown / Experience Selection */}
            {(field.type === "dropdown" || field.type === "experience_select") && (
              <select
                value={value ?? ""}
                onChange={(e) => setAnswer(field.fieldId, e.target.value)}
                className={baseInputCls}
              >
                <option value="">{field.placeholder || "Select an option"}</option>
                {(field.options || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {/* Single choice */}
            {field.type === "single_choice" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {(field.options || []).map((opt) => {
                  const selected = value === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer transition-all ${
                        selected
                          ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-semibold"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name={field.fieldId}
                        value={opt}
                        checked={selected}
                        onChange={() => setAnswer(field.fieldId, opt)}
                        className="accent-blue-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Yes / No */}
            {field.type === "yes_no" && (
              <div className="flex items-center gap-3 pt-1">
                {["Yes", "No"].map((opt) => {
                  const selected = value === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswer(field.fieldId, opt)}
                      className={`px-5 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                        selected
                          ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                          : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Multiple choice */}
            {field.type === "multiple_choice" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {(field.options || []).map((opt) => {
                  const arr: string[] = Array.isArray(value) ? value : [];
                  const checked = arr.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer transition-all ${
                        checked
                          ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-semibold"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMultiChoice(field.fieldId, opt)}
                        className="accent-blue-600 rounded"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* File / Resume Upload */}
            {(field.type === "file_upload" || field.type === "resume_upload") && (
              <div className="pt-1">
                {pickedFile ? (
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {pickedFile.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {(pickedFile.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleFilePick(field, null)}
                      className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 transition-colors cursor-pointer"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label
                    className={`flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                      errorMsg
                        ? "border-rose-400 bg-rose-50/30"
                        : "border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/60 hover:border-blue-500 hover:bg-blue-50/30 dark:hover:bg-slate-900"
                    }`}
                  >
                    <Upload className="w-6 h-6 text-blue-600 dark:text-blue-400 mb-2" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Click to upload {field.type === "resume_upload" ? "Resume / CV" : "file"}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      {field.type === "resume_upload"
                        ? "PDF, DOC, DOCX"
                        : (field.validation?.allowedFileTypes || [".pdf", ".doc", ".docx", ".png", ".jpg"]).join(", ")}{" "}
                      • Max {field.validation?.maxFileSizeMB || 10}MB
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      accept={
                        field.type === "resume_upload"
                          ? ".pdf,.doc,.docx"
                          : (field.validation?.allowedFileTypes || [".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg", ".webp", ".txt"]).join(",")
                      }
                      onChange={(e) => handleFilePick(field, e.target.files?.[0] || null)}
                    />
                  </label>
                )}
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>
        );
      })}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
        {mode === "preview" ? (
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Test Form Validation (Preview)</span>
          </button>
        ) : (
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Review & Submit Application</span>
          </button>
        )}
      </div>
    </form>
  );
}
