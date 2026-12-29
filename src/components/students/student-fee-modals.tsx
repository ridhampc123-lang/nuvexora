"use client";

import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { studentAdminApi } from "@/lib/api/student-api";
import {
  X,
  Plus,
  Trash2,
  IndianRupee,
  History,
  CheckCircle2,
  CreditCard,
  Loader2,
  Ban,
} from "lucide-react";
import { toast } from "sonner";

interface EditablePhase {
  _id?: string;
  title: string;
  description?: string;
  amountInr: number;
  paidAmountInr?: number;
  dueDate?: string;
  status?: "pending" | "partially_paid" | "paid" | "waived";
}

export function StudentFeeEditorModal({
  open,
  onClose,
  student,
  feePlan,
  apiPrefix = "/admin/students",
}: {
  open: boolean;
  onClose: () => void;
  student: any;
  feePlan: any;
  apiPrefix?: string;
}) {
  const queryClient = useQueryClient();
  const [phases, setPhases] = useState<EditablePhase[]>([]);
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [manualPhaseId, setManualPhaseId] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualMethod, setManualMethod] = useState("upi");
  const [manualRef, setManualRef] = useState("");
  const [manualNotes, setManualNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setNotes(feePlan?.notes || "");
    setReason("");
    setManualPhaseId("");
    setManualAmount("");
    setManualRef("");
    setManualNotes("");

    if (feePlan?.phases?.length > 0) {
      setPhases(
        feePlan.phases.map((p: any) => ({
          _id: p._id,
          title: p.title,
          description: p.description || "",
          amountInr: Number(p.amountInr ?? 0),
          paidAmountInr: Number(p.paidAmountInr ?? 0),
          dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : "",
          status: p.status,
        }))
      );
    } else {
      setPhases([
        {
          title: "Phase 1 - Registration Fee",
          description: "",
          amountInr: 0,
          paidAmountInr: 0,
          dueDate: "",
          status: "pending",
        },
      ]);
    }
  }, [open, feePlan]);

  const invalidateFees = () => {
    queryClient.invalidateQueries({ queryKey: ["student-admin-detail", student?._id] });
    queryClient.invalidateQueries({ queryKey: ["student-admin-list"] });
    queryClient.invalidateQueries({ queryKey: ["admin-income-overview"] });
    queryClient.invalidateQueries({ queryKey: ["admin-all-student-fee-payments"] });
  };

  const savePlanMutation = useMutation({
    mutationFn: () =>
      studentAdminApi.updateStudentFees(
        student._id,
        {
          phases: phases.map((p) => ({
            _id: p._id,
            title: p.title,
            description: p.description,
            amountInr: Number(p.amountInr),
            dueDate: p.dueDate || null,
            status: p.status === "waived" ? "waived" : "pending",
          })),
          notes,
          reason,
        },
        apiPrefix
      ),
    onSuccess: () => {
      toast.success("Fee plan & phase prices updated!");
      invalidateFees();
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to update fee plan");
    },
  });

  const manualPaymentMutation = useMutation({
    mutationFn: () =>
      studentAdminApi.recordManualFeePayment(
        student._id,
        {
          phaseId: manualPhaseId,
          amountInr: Number(manualAmount),
          method: manualMethod,
          referenceNumber: manualRef,
          notes: manualNotes,
        },
        apiPrefix
      ),
    onSuccess: () => {
      toast.success("Manual payment recorded!");
      invalidateFees();
      setManualPhaseId("");
      setManualAmount("");
      setManualRef("");
      setManualNotes("");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to record payment");
    },
  });

  if (!open || !student) return null;

  const computedTotal = phases.reduce(
    (sum, p) => (p.status === "waived" ? sum : sum + (Number(p.amountInr) || 0)),
    0
  );
  const computedPaid = phases.reduce((sum, p) => sum + (Number(p.paidAmountInr) || 0), 0);
  const computedPending = Math.max(0, computedTotal - computedPaid);

  const unpaidServerPhases = (feePlan?.phases || []).filter(
    (p: any) => p.status !== "waived" && (Number(p.amountInr) - Number(p.paidAmountInr || 0)) > 0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-emerald-600" />
              Manage Student Fees &amp; Phases — {student.name}
            </h2>
            <p className="text-[11px] text-slate-500 font-mono">{student.studentId} • Edit prices anytime (all changes are audited)</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Live Totals Strip */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] font-bold uppercase text-slate-400">New Total Fee</div>
              <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                ₹{computedTotal.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60">
              <div className="text-[10px] font-bold uppercase text-emerald-600">Already Paid</div>
              <div className="text-lg font-extrabold font-mono text-emerald-600">
                ₹{computedPaid.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60">
              <div className="text-[10px] font-bold uppercase text-amber-600">Remaining Balance</div>
              <div className="text-lg font-extrabold font-mono text-amber-600">
                ₹{computedPending.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Phases Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Fee Phases ({phases.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setPhases([
                    ...phases,
                    {
                      title: `Phase ${phases.length + 1}`,
                      description: "",
                      amountInr: 0,
                      paidAmountInr: 0,
                      dueDate: "",
                      status: "pending",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-xs font-bold hover:bg-blue-100"
              >
                <Plus className="w-3.5 h-3.5" /> Add Phase
              </button>
            </div>

            {phases.map((phase, idx) => {
              const hasPaid = (phase.paidAmountInr || 0) > 0;
              const isWaived = phase.status === "waived";
              return (
                <div
                  key={phase._id || `new-${idx}`}
                  className={`p-3.5 rounded-xl border space-y-2.5 ${
                    isWaived
                      ? "bg-slate-100/70 dark:bg-slate-800/40 border-dashed border-slate-300 dark:border-slate-700 opacity-75"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-blue-600 uppercase">
                      Phase {idx + 1}
                      {hasPaid && (
                        <span className="ml-2 text-emerald-600">
                          (Paid: ₹{(phase.paidAmountInr || 0).toLocaleString("en-IN")})
                        </span>
                      )}
                      {isWaived && <span className="ml-2 text-slate-500">[WAIVED]</span>}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!hasPaid && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...phases];
                            next[idx].status = isWaived ? "pending" : "waived";
                            setPhases(next);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                        >
                          <Ban className="w-3 h-3" /> {isWaived ? "Restore" : "Waive"}
                        </button>
                      )}
                      {!hasPaid && phases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPhases(phases.filter((_, i) => i !== idx))}
                          className="p-1 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Remove unpaid phase"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Phase Title"
                      value={phase.title}
                      onChange={(e) => {
                        const next = [...phases];
                        next[idx].title = e.target.value;
                        setPhases(next);
                      }}
                      className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                    <div className="sm:col-span-3 relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                        ₹
                      </span>
                      <input
                        type="number"
                        required
                        min={phase.paidAmountInr || 0}
                        step="1"
                        placeholder="Amount"
                        value={phase.amountInr}
                        onChange={(e) => {
                          const next = [...phases];
                          next[idx].amountInr = Number(e.target.value);
                          setPhases(next);
                        }}
                        className="w-full pl-6 pr-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold"
                      />
                    </div>
                    <input
                      type="date"
                      value={phase.dueDate || ""}
                      onChange={(e) => {
                        const next = [...phases];
                        next[idx].dueDate = e.target.value;
                        setPhases(next);
                      }}
                      className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Optional note/description for student"
                    value={phase.description || ""}
                    onChange={(e) => {
                      const next = [...phases];
                      next[idx].description = e.target.value;
                      setPhases(next);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                  />
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Reason for price change (stored in audit log)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <input
              type="text"
              placeholder="General fee notes for student"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savePlanMutation.isPending}
              onClick={() => savePlanMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {savePlanMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Fee Plan &amp; Prices
            </button>
          </div>

          {/* Manual Offline Payment Recording */}
          {unpaidServerPhases.length > 0 && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" /> Record Offline / Manual Payment (Cash, UPI, Bank)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={manualPhaseId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setManualPhaseId(id);
                    const found = unpaidServerPhases.find((p: any) => p._id === id);
                    if (found) {
                      setManualAmount(
                        String(Math.max(0, Number(found.amountInr) - Number(found.paidAmountInr || 0)))
                      );
                    }
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">-- Select Unpaid Phase --</option>
                  {unpaidServerPhases.map((p: any) => {
                    const due = Math.max(0, Number(p.amountInr) - Number(p.paidAmountInr || 0));
                    return (
                      <option key={p._id} value={p._id}>
                        Phase {p.phaseNumber}: {p.title} (Due: ₹{due.toLocaleString("en-IN")})
                      </option>
                    );
                  })}
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="Amount Paid (₹)"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold"
                />
                <select
                  value={manualMethod}
                  onChange={(e) => setManualMethod(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer / NEFT / IMPS</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card / POS</option>
                </select>
                <input
                  type="text"
                  placeholder="UTR / Reference Number (optional)"
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  placeholder="Payment note (optional)"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  disabled={!manualPhaseId || !manualAmount || manualPaymentMutation.isPending}
                  onClick={() => manualPaymentMutation.mutate()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Record Payment
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function StudentFeeAuditModal({
  open,
  onClose,
  student,
  feePlan,
  payments = [],
  auditLogs = [],
}: {
  open: boolean;
  onClose: () => void;
  student: any;
  feePlan: any;
  payments?: any[];
  auditLogs?: any[];
}) {
  if (!open || !student) return null;

  const badgeClass = (action: string) => {
    if (action.includes("CAPTURED") || action.includes("MANUAL_PAYMENT") || action.includes("RECONCILED")) {
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    }
    if (action.includes("FAILED")) {
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    }
    if (action.includes("PRICE_CHANGED") || action.includes("UPDATED")) {
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
    }
    if (action.includes("REMOVED") || action.includes("WAIVED")) {
      return "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
    }
    return "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" />
              Fee Audit Trail — {student.name}
            </h2>
            <p className="text-[11px] text-slate-500 font-mono">
              {student.studentId} • Complete history of prices, edits, and payments
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50/70 dark:bg-slate-950/30 border-b border-slate-200 dark:border-slate-800 text-center">
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400">Total Fee</div>
            <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white">
              ₹{Number(feePlan?.totalAmountInr || 0).toLocaleString("en-IN")}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-emerald-600">Paid</div>
            <div className="text-base font-extrabold font-mono text-emerald-600">
              ₹{Number(feePlan?.paidAmountInr || 0).toLocaleString("en-IN")}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-amber-600">Remaining</div>
            <div className="text-base font-extrabold font-mono text-amber-600">
              ₹{Number(feePlan?.pendingAmountInr || 0).toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Audit Timeline */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Audit Events ({auditLogs.length})
            </h3>
            {auditLogs.length === 0 ? (
              <div className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                No fee audit events recorded yet for this student.
              </div>
            ) : (
              <div className="space-y-2">
                {auditLogs.map((log: any) => (
                  <div
                    key={log._id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${badgeClass(
                          log.action
                        )}`}
                      >
                        {log.action.replace(/_/g, " ")}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {log.description}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>
                        By: <strong>{log.actorName}</strong> ({log.actorRole})
                      </span>
                      {log.amountInr !== undefined && (
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                          ₹{Number(log.amountInr).toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    {(log.previousValue?.amountInr !== undefined ||
                      log.newValue?.amountInr !== undefined) && (
                      <div className="text-[11px] font-mono text-slate-500 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 rounded-lg inline-block">
                        {log.previousValue?.amountInr !== undefined
                          ? `₹${Number(log.previousValue.amountInr).toLocaleString("en-IN")} → `
                          : ""}
                        {log.newValue?.amountInr !== undefined
                          ? `₹${Number(log.newValue.amountInr).toLocaleString("en-IN")}`
                          : ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Transactions */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Payment Transactions ({payments.length})
            </h3>
            {payments.length === 0 ? (
              <div className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                No payment transactions yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 px-3">Phase</th>
                      <th className="py-2 px-3">Source / Ref</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.map((p: any) => (
                      <tr key={p._id}>
                        <td className="py-2 px-3 font-medium">
                          P{p.phaseNumber}: {p.phaseTitle}
                        </td>
                        <td className="py-2 px-3 font-mono">
                          {p.paymentSource.toUpperCase()} •{" "}
                          {p.razorpayPaymentId || p.referenceNumber || p.razorpayOrderId || "—"}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold">
                          ₹{Number(p.amountInr).toLocaleString("en-IN")}
                        </td>
                        <td className="py-2 px-3 uppercase font-bold">{p.status}</td>
                        <td className="py-2 px-3 text-slate-500">
                          {new Date(p.capturedAt || p.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
