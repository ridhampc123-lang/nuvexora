"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  useCareerAssistanceAdminFormConfigQuery,
  useResetCareerAssistanceFormConfigMutation,
  useUpdateCareerAssistanceFormConfigMutation,
} from "@/hooks/use-career-assistance-queries";
import { getCareerAssistanceErrorMessage } from "@/lib/api/career-assistance-api";
import type {
  CareerAssistanceFormFieldConfig,
  CareerAssistanceFormStepConfig,
  DynamicFieldType,
} from "@/types/career-assistance";

const FIELD_TYPES: Array<{ value: DynamicFieldType; label: string }> = [
  { value: "pills", label: "Clickable Pills (Single Choice)" },
  { value: "select", label: "Dropdown Select" },
  { value: "multi_select", label: "Multi-Select Checkboxes" },
  { value: "text", label: "Short Text Input" },
  { value: "textarea", label: "Long Text / Notes" },
  { value: "email", label: "Email Input" },
  { value: "phone", label: "Mobile Number Input" },
  { value: "url", label: "Website / Profile URL" },
  { value: "file_upload", label: "Resume / File Upload" },
];

const CORE_KEYS = new Set(["fullName", "email", "phone", "resume"]);

export function CareerAssistanceFormBuilder({ canEdit }: { canEdit: boolean }) {
  const configQuery = useCareerAssistanceAdminFormConfigQuery(true);
  const saveMut = useUpdateCareerAssistanceFormConfigMutation();
  const resetMut = useResetCareerAssistanceFormConfigMutation();

  const [steps, setSteps] = useState<CareerAssistanceFormStepConfig[]>([]);
  const [newOptDrafts, setNewOptDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (configQuery.data?.steps) {
      setSteps(
        [...configQuery.data.steps]
          .sort((a, b) => a.order - b.order)
          .map((s) => ({
            ...s,
            fields: [...(s.fields || [])].sort((a, b) => a.order - b.order),
          }))
      );
    }
  }, [configQuery.data]);

  const stepHasCoreField = (step: CareerAssistanceFormStepConfig) =>
    step.fields.some((f) => f.isSystemCore || CORE_KEYS.has(f.fieldKey));

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setSteps(copy.map((s, i) => ({ ...s, order: i })));
  };

  const addStep = () => {
    const id = `custom_step_${Date.now().toString().slice(-5)}`;
    setSteps((prev) => [
      ...prev,
      {
        stepId: id,
        title: "New Custom Step",
        subtitle: "Select the option that fits best.",
        enabled: true,
        order: prev.length,
        fields: [
          {
            fieldKey: `custom_field_${Date.now().toString().slice(-5)}`,
            label: "New Question",
            type: "pills",
            required: false,
            enabled: true,
            allowOther: true,
            options: ["Option A", "Option B", "Option C"],
            order: 0,
          },
        ],
      },
    ]);
  };

  const removeStep = (idx: number) => {
    const step = steps[idx];
    if (stepHasCoreField(step)) {
      toast.error("Steps containing core required fields (Name, Email, Phone, Resume) cannot be deleted.");
      return;
    }
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i })));
  };

  const updateStep = (idx: number, patch: Partial<CareerAssistanceFormStepConfig>) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addField = (stepIdx: number) => {
    const fieldKey = `field_${Date.now().toString().slice(-6)}`;
    setSteps((prev) =>
      prev.map((s, i) =>
        i === stepIdx
          ? {
              ...s,
              fields: [
                ...s.fields,
                {
                  fieldKey,
                  label: "New Option Question",
                  placeholder: "",
                  type: "pills",
                  required: false,
                  enabled: true,
                  allowOther: true,
                  options: ["Choice 1", "Choice 2"],
                  order: s.fields.length,
                },
              ],
            }
          : s
      )
    );
  };

  const updateField = (
    stepIdx: number,
    fieldIdx: number,
    patch: Partial<CareerAssistanceFormFieldConfig>
  ) => {
    setSteps((prev) =>
      prev.map((s, i) =>
        i === stepIdx
          ? {
              ...s,
              fields: s.fields.map((f, fi) => (fi === fieldIdx ? { ...f, ...patch } : f)),
            }
          : s
      )
    );
  };

  const moveField = (stepIdx: number, fieldIdx: number, dir: -1 | 1) => {
    const step = steps[stepIdx];
    const target = fieldIdx + dir;
    if (target < 0 || target >= step.fields.length) return;
    const copyFields = [...step.fields];
    const [removed] = copyFields.splice(fieldIdx, 1);
    copyFields.splice(target, 0, removed);
    updateStep(stepIdx, { fields: copyFields.map((f, idx) => ({ ...f, order: idx })) });
  };

  const removeField = (stepIdx: number, fieldIdx: number) => {
    const step = steps[stepIdx];
    const field = step.fields[fieldIdx];
    if (field.isSystemCore || CORE_KEYS.has(field.fieldKey)) {
      toast.error(`Core field "${field.label}" cannot be removed.`);
      return;
    }
    if (step.fields.length <= 1) {
      toast.error("Each step must have at least one field. Remove the step instead.");
      return;
    }
    updateStep(stepIdx, {
      fields: step.fields
        .filter((_, fi) => fi !== fieldIdx)
        .map((f, idx) => ({ ...f, order: idx })),
    });
  };

  const addOptionToField = (stepIdx: number, fieldIdx: number, key: string) => {
    const raw = (newOptDrafts[key] || "").trim();
    if (!raw) return;
    const additions = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const current = steps[stepIdx].fields[fieldIdx].options || [];
    const merged = Array.from(new Set([...current, ...additions]));
    updateField(stepIdx, fieldIdx, { options: merged });
    setNewOptDrafts((prev) => ({ ...prev, [key]: "" }));
  };

  const handleSave = async () => {
    try {
      await saveMut.mutateAsync(steps);
      toast.success("Career Assistance registration steps & options saved live!");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to save form configuration."));
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Reset all registration steps & options back to the default template?")) {
      return;
    }
    try {
      const res = await resetMut.mutateAsync();
      setSteps(res.steps);
      toast.success("Form steps reset to defaults.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to reset form configuration."));
    }
  };

  if (configQuery.isLoading) {
    return (
      <div className="py-16 text-center text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
        <span className="text-xs font-semibold">Loading dynamic registration steps...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <span>Dynamic Registration Steps & Options Manager</span>
          </div>
          <p className="text-xs text-slate-500">
            Add, remove, reorder, or customize registration steps and clickable options shown on{" "}
            <code className="font-mono">/career-assistance</code>. Changes go live immediately.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-blue-600" />
              Add Step
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={resetMut.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saveMut.isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              {saveMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Save Form & Steps
            </button>
          </div>
        )}
      </div>

      {/* Steps List */}
      <div className="space-y-4">
        {steps.map((step, sIdx) => {
          const hasCore = stepHasCoreField(step);
          return (
            <div
              key={step.stepId}
              className={`rounded-2xl border p-5 space-y-4 transition-colors ${
                step.enabled
                  ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  : "border-slate-200/70 dark:border-slate-800/50 bg-slate-50/70 dark:bg-slate-950/60 opacity-75"
              }`}
            >
              {/* Step Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex-1 min-w-[240px] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Step {sIdx + 1} Title
                    </label>
                    <input
                      disabled={!canEdit}
                      value={step.title}
                      onChange={(e) => updateStep(sIdx, { title: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Step Subtitle / Hint
                    </label>
                    <input
                      disabled={!canEdit}
                      value={step.subtitle || ""}
                      onChange={(e) => updateStep(sIdx, { subtitle: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1.5 pt-4 sm:pt-0">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold mr-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={step.enabled}
                        disabled={hasCore}
                        onChange={(e) => updateStep(sIdx, { enabled: e.target.checked })}
                      />
                      <span>Enabled</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => moveStep(sIdx, -1)}
                      disabled={sIdx === 0}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move Step Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(sIdx, 1)}
                      disabled={sIdx === steps.length - 1}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move Step Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(sIdx)}
                      disabled={hasCore}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 disabled:opacity-30 cursor-pointer"
                      title={hasCore ? "Core step cannot be deleted" : "Delete Step"}
                    >
                      {hasCore ? <Lock className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>

              {/* Fields inside Step */}
              <div className="space-y-3">
                {step.fields.map((field, fIdx) => {
                  const isCore = Boolean(field.isSystemCore || CORE_KEYS.has(field.fieldKey));
                  const hasOptions = ["pills", "select", "multi_select"].includes(field.type);
                  const draftKey = `${step.stepId}:${field.fieldKey}`;

                  return (
                    <div
                      key={field.fieldKey}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex-1 min-w-[200px] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            disabled={!canEdit}
                            value={field.label}
                            onChange={(e) => updateField(sIdx, fIdx, { label: e.target.value })}
                            placeholder="Field Label"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                          />
                          <select
                            disabled={!canEdit || isCore}
                            value={field.type}
                            onChange={(e) =>
                              updateField(sIdx, fIdx, { type: e.target.value as DynamicFieldType })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          >
                            {FIELD_TYPES.map((ft) => (
                              <option key={ft.value} value={ft.value}>
                                {ft.label}
                              </option>
                            ))}
                          </select>
                          <input
                            disabled={!canEdit}
                            value={field.placeholder || ""}
                            onChange={(e) =>
                              updateField(sIdx, fIdx, { placeholder: e.target.value })
                            }
                            placeholder="Placeholder / hint (optional)"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>

                        {canEdit && (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={field.required}
                                disabled={isCore}
                                onChange={(e) =>
                                  updateField(sIdx, fIdx, { required: e.target.checked })
                                }
                              />
                              <span>Required</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={field.enabled}
                                disabled={isCore}
                                onChange={(e) =>
                                  updateField(sIdx, fIdx, { enabled: e.target.checked })
                                }
                              />
                              <span>Visible</span>
                            </label>
                            {field.type === "pills" && (
                              <label className="inline-flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(field.allowOther)}
                                  onChange={(e) =>
                                    updateField(sIdx, fIdx, { allowOther: e.target.checked })
                                  }
                                />
                                <span>Allow Other</span>
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={() => moveField(sIdx, fIdx, -1)}
                              disabled={fIdx === 0}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveField(sIdx, fIdx, 1)}
                              disabled={fIdx === step.fields.length - 1}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeField(sIdx, fIdx)}
                              disabled={isCore}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700 text-rose-600 disabled:opacity-30 cursor-pointer"
                              title={isCore ? "Core field protected" : "Remove Field"}
                            >
                              {isCore ? <Lock className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                            </button>
                          </div>
                        )}
                      </div>

                      {hasOptions && (
                        <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                          <div className="flex flex-wrap gap-1.5">
                            {(field.options || []).map((opt) => (
                              <span
                                key={opt}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium"
                              >
                                {opt}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateField(sIdx, fIdx, {
                                        options: field.options.filter((x) => x !== opt),
                                      })
                                    }
                                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>

                          {canEdit && (
                            <div className="flex gap-2">
                              <input
                                value={newOptDrafts[draftKey] || ""}
                                onChange={(e) =>
                                  setNewOptDrafts((prev) => ({
                                    ...prev,
                                    [draftKey]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    addOptionToField(sIdx, fIdx, draftKey);
                                  }
                                }}
                                placeholder="Add option(s) — comma separated, press Enter"
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => addOptionToField(sIdx, fIdx, draftKey)}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-bold text-xs cursor-pointer"
                              >
                                + Add Option
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => addField(sIdx)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-blue-600 hover:bg-blue-50/50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Field / Option Group to &quot;{step.title}&quot;
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
