"use client";

import React, { useEffect, useState } from "react";
import { studentApi } from "@/lib/api/student-api";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      return resolve(true);
    }
    const existing = document.getElementById("razorpay-checkout-js");
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-checkout-js";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function StudentFeesPage() {
  const [loading, setLoading] = useState(true);
  const [payingPhaseId, setPayingPhaseId] = useState<string | null>(null);
  const [feeData, setFeeData] = useState<{
    student: { studentId: string; name: string; email: string };
    feePlan: any;
    payments: any[];
  } | null>(null);

  const loadFees = async () => {
    setLoading(true);
    try {
      const data = await studentApi.getFees();
      setFeeData(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load fee details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFees();
  }, []);

  const handlePayPhase = async (phase: any) => {
    setPayingPhaseId(phase._id);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        toast.error("Unable to load payment gateway. Please check your internet connection.");
        setPayingPhaseId(null);
        return;
      }

      const order = await studentApi.createFeeOrder(phase._id);

      const options = {
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency || "INR",
        name: "Softverra Technologies",
        description: `Student Fee — Phase ${phase.phaseNumber}: ${order.phaseTitle}`,
        order_id: order.orderId,
        prefill: {
          name: order.studentName,
          email: order.studentEmail,
          contact: order.studentPhone || "",
        },
        theme: { color: "#2563EB" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await studentApi.verifyFeePayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            toast.success("Payment successful! Your fee balance has been updated.");
            loadFees();
          } catch (verifyErr: any) {
            toast.error(
              verifyErr?.response?.data?.message ||
                "Payment verification is pending. Please refresh in a moment."
            );
            loadFees();
          } finally {
            setPayingPhaseId(null);
          }
        },
        modal: {
          ondismiss: async () => {
            try {
              await studentApi.recordFeePaymentFailure({
                razorpayOrderId: order.orderId,
                reason: "Checkout closed by student",
                status: "cancelled",
              });
            } catch {}
            setPayingPhaseId(null);
            loadFees();
          },
        },
      };

      if (!window.Razorpay) {
        toast.error("Razorpay checkout failed to initialize. Please retry.");
        setPayingPhaseId(null);
        return;
      }

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", async (failRes: any) => {
        try {
          await studentApi.recordFeePaymentFailure({
            razorpayOrderId: order.orderId,
            reason: failRes?.error?.description || "Payment failed",
            status: "failed",
          });
        } catch {}
        toast.error(failRes?.error?.description || "Payment failed. Please try again.");
        setPayingPhaseId(null);
        loadFees();
      });
      rzp.open();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Unable to initiate payment.");
      setPayingPhaseId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
      </div>
    );
  }

  const plan = feeData?.feePlan;
  const payments = feeData?.payments || [];
  const totalInr = Number(plan?.totalAmountInr || 0);
  const paidInr = Number(plan?.paidAmountInr || 0);
  const pendingInr = Number(plan?.pendingAmountInr || 0);
  const paidPercent = totalInr > 0 ? Math.min(100, Math.round((paidInr / totalInr) * 100)) : 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-blue-600" />
            Fees &amp; Payments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            View your phase-wise fee schedule, pay securely via Razorpay, and track receipts.
          </p>
        </div>
        <button
          onClick={loadFees}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {!plan || (plan.phases || []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <IndianRupee className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
            No Fee Schedule Assigned Yet
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your administrator has not assigned a fee schedule or payment phases to your account yet. Please check back later or contact support.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase text-slate-400">Total Fee</div>
              <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                ₹{totalInr.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {plan.phases.length} scheduled phase(s)
              </div>
            </div>
            <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
              <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                Total Paid
              </div>
              <div className="text-2xl font-extrabold font-mono text-emerald-600 mt-1">
                ₹{paidInr.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-1">
                {paidPercent}% completed
              </div>
            </div>
            <div className="p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
              <div className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                Remaining Balance
              </div>
              <div className="text-2xl font-extrabold font-mono text-amber-600 mt-1">
                ₹{pendingInr.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-1 uppercase font-bold">
                Status: {String(plan.status).replace("_", " ")}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Fee Payment Progress</span>
              <span className="font-mono text-blue-600">{paidPercent}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
                style={{ width: `${paidPercent}%` }}
              />
            </div>
            {plan.notes && (
              <p className="text-[11px] text-slate-500 pt-1">
                <strong>Admin Note:</strong> {plan.notes}
              </p>
            )}
          </div>

          {/* Phase-wise Schedule */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Payment Phases
            </h2>
            <div className="space-y-3">
              {plan.phases.map((phase: any) => {
                const phaseAmount = Number(phase.amountInr || 0);
                const phasePaid = Number(phase.paidAmountInr || 0);
                const phaseDue = Math.max(0, phaseAmount - phasePaid);
                const isPaid = phase.status === "paid";
                const isWaived = phase.status === "waived";
                const canPay = !isPaid && !isWaived && phaseDue >= 1;

                return (
                  <div
                    key={phase._id}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold uppercase">
                          Phase {phase.phaseNumber}
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {phase.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isPaid
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : isWaived
                              ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              : phase.status === "partially_paid"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}
                        >
                          {String(phase.status).replace("_", " ")}
                        </span>
                      </div>
                      {phase.description && (
                        <p className="text-xs text-slate-500">{phase.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                        <span className="font-mono">
                          Amount: <strong>₹{phaseAmount.toLocaleString("en-IN")}</strong>
                        </span>
                        <span className="font-mono text-emerald-600">
                          Paid: <strong>₹{phasePaid.toLocaleString("en-IN")}</strong>
                        </span>
                        {!isWaived && phaseDue > 0 && (
                          <span className="font-mono text-amber-600">
                            Due: <strong>₹{phaseDue.toLocaleString("en-IN")}</strong>
                          </span>
                        )}
                        {phase.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Due: {new Date(phase.dueDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isPaid ? (
                        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4" /> Paid
                        </div>
                      ) : isWaived ? (
                        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold">
                          Waived
                        </div>
                      ) : canPay ? (
                        <button
                          onClick={() => handlePayPhase(phase)}
                          disabled={payingPhaseId !== null}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 disabled:opacity-60"
                        >
                          {payingPhaseId === phase._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          Pay ₹{phaseDue.toLocaleString("en-IN")}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <AlertCircle className="w-3.5 h-3.5" /> Unavailable
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment History */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-sm font-extrabold">Payment History &amp; Receipts</h2>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-400">No payment transactions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                      <th className="py-2 pr-4">Phase</th>
                      <th className="py-2 pr-4">Reference / Payment ID</th>
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4">Amount</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.map((p: any) => (
                      <tr key={p._id}>
                        <td className="py-3 pr-4 font-semibold">
                          Phase {p.phaseNumber}: {p.phaseTitle}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[11px]">
                          {p.razorpayPaymentId || p.referenceNumber || p.razorpayOrderId || "—"}
                        </td>
                        <td className="py-3 pr-4 uppercase">{p.method || p.paymentSource}</td>
                        <td className="py-3 pr-4 font-mono font-bold">
                          ₹{Number(p.amountInr || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 pr-4 uppercase font-bold">
                          <span
                            className={
                              p.status === "captured"
                                ? "text-emerald-600"
                                : p.status === "failed" || p.status === "cancelled"
                                ? "text-rose-500"
                                : "text-amber-600"
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 text-slate-500">
                          {new Date(p.capturedAt || p.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
