"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import {
  useAdminPaymentsQuery,
  useCreateAdminPaymentMutation,
  useUpdateAdminPaymentMutation,
  useDeleteAdminPaymentMutation,
  useAdminInvoicesQuery,
  useAdminClientsQuery,
} from "@/hooks/use-api-queries";
import { incomeApi } from "@/lib/api/income-api";
import { studentAdminApi } from "@/lib/api/student-api";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Plus,
  CreditCard,
  Receipt,
  Award,
  GraduationCap,
  Building2,
  IndianRupee,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";

type IncomeTab = "overview" | "client" | "certificates" | "career" | "students";

export default function PaymentsPage() {
  const [activeTab, setActiveTab] = useState<IncomeTab>("overview");

  const { data: payments = [], isLoading } = useAdminPaymentsQuery();
  const { data: invoices = [] } = useAdminInvoicesQuery();
  const { data: clients = [] } = useAdminClientsQuery();

  const {
    data: income,
    isLoading: isIncomeLoading,
    refetch: refetchIncome,
  } = useQuery({
    queryKey: ["admin-income-overview"],
    queryFn: incomeApi.getOverview,
  });

  const {
    data: studentFeeData,
    refetch: refetchStudentFees,
  } = useQuery({
    queryKey: ["admin-all-student-fee-payments"],
    queryFn: () => studentAdminApi.listFeePayments("/admin/students"),
  });

  const createPayment = useCreateAdminPaymentMutation();
  const updatePayment = useUpdateAdminPaymentMutation();
  const deletePayment = useDeleteAdminPaymentMutation();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<any>(null);

  const [formData, setFormData] = useState({
    invoiceId: "",
    clientId: "",
    amount: 0,
    paymentMethod: "card",
    transactionId: "",
    status: "completed",
  });

  const openDrawer = (payment?: any) => {
    if (payment) {
      setEditingPayment(payment);
      setFormData({
        invoiceId: payment.invoiceId?._id || "",
        clientId: payment.clientId?._id || "",
        amount: payment.amount,
        paymentMethod: payment.paymentMethod,
        transactionId: payment.transactionId,
        status: payment.status,
      });
    } else {
      setEditingPayment(null);
      setFormData({
        invoiceId: "",
        clientId: "",
        amount: 0,
        paymentMethod: "card",
        transactionId: `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
        status: "completed",
      });
    }
    setIsDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPayment) {
      updatePayment.mutate(
        { id: editingPayment._id, ...formData },
        {
          onSuccess: () => {
            setIsDrawerOpen(false);
            refetchIncome();
          },
        }
      );
    } else {
      createPayment.mutate(formData, {
        onSuccess: () => {
          setIsDrawerOpen(false);
          refetchIncome();
        },
      });
    }
  };

  const columns: Column<any>[] = [
    {
      header: "Transaction ID",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white font-mono">
              {row.transactionId}
            </div>
            <div className="text-[10px] text-slate-500">
              Invoice: {row.invoiceId?.invoiceNumber || "Unknown"}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: "Client",
      cell: (row) => (
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {row.clientId?.name || "Unknown Client"}
        </div>
      ),
    },
    {
      header: "Amount",
      cell: (row) => (
        <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono">
          ₹{Number(row.amount || 0).toLocaleString("en-IN")}
        </div>
      ),
    },
    {
      header: "Method",
      cell: (row) => (
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
          {row.paymentMethod?.replace("_", " ")}
        </span>
      ),
    },
    {
      header: "Status",
      cell: (row) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            row.status === "completed"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
              : row.status === "failed"
              ? "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
              : "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30"
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "Actions",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => openDrawer(row)}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Edit
          </button>
          <button
            onClick={() =>
              deletePayment.mutate(row._id, { onSuccess: () => refetchIncome() })
            }
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  const handleReconcileStudentPayment = async (paymentId: string) => {
    try {
      const res = await studentAdminApi.reconcileFeePayment(paymentId, "/admin/students");
      toast.success(res?.message || "Reconciliation completed.");
      refetchStudentFees();
      refetchIncome();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to reconcile payment.");
    }
  };

  const sources = income?.sources;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-3xl border border-slate-800">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <IndianRupee className="w-3.5 h-3.5" />
            Unified Income &amp; Revenue Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
            Total Income: ₹{(income?.totalCombinedIncomeInr ?? 0).toLocaleString("en-IN")}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Consolidated verified earnings from Certificates, Career Guidance, Student Fees, and Client Invoices.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              refetchIncome();
              refetchStudentFees();
              toast.success("Income overview refreshed");
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold border border-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={() => openDrawer()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold shadow-lg shadow-emerald-600/20"
          >
            <Plus className="w-3.5 h-3.5" /> Record Client Payment
          </button>
        </div>
      </div>

      {/* 4 Income Source Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setActiveTab("certificates")}
          className={`text-left p-5 rounded-2xl border transition ${
            activeTab === "certificates"
              ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400"
          }`}
        >
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Certificate Income</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-mono">
            ₹{(sources?.certificates.netIncomeInr ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Gross: ₹{(sources?.certificates.grossIncomeInr ?? 0).toLocaleString("en-IN")} • Refunds: ₹
            {(sources?.certificates.refundedInr ?? 0).toLocaleString("en-IN")}
          </div>
        </button>

        <button
          onClick={() => setActiveTab("career")}
          className={`text-left p-5 rounded-2xl border transition ${
            activeTab === "career"
              ? "border-purple-600 bg-purple-50/70 dark:bg-purple-950/40"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-purple-400"
          }`}
        >
          <div className="flex items-center justify-between text-purple-600 dark:text-purple-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Career Guidance</span>
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-mono">
            ₹{(sources?.careerGuidance.netIncomeInr ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {sources?.careerGuidance.count ?? 0} paid • Refunds: ₹
            {(sources?.careerGuidance.refundedInr ?? 0).toLocaleString("en-IN")}
          </div>
        </button>

        <button
          onClick={() => setActiveTab("students")}
          className={`text-left p-5 rounded-2xl border transition ${
            activeTab === "students"
              ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400"
          }`}
        >
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Student Fees</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-mono">
            ₹{(sources?.studentFees.netIncomeInr ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-1">
            Pending Dues: ₹{(sources?.studentFees.pendingDuesInr ?? 0).toLocaleString("en-IN")}
          </div>
        </button>

        <button
          onClick={() => setActiveTab("client")}
          className={`text-left p-5 rounded-2xl border transition ${
            activeTab === "client"
              ? "border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400"
          }`}
        >
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-[11px] font-bold uppercase tracking-wider">Client Payments</span>
            <Building2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2 font-mono">
            ₹{(sources?.clientPayments.netIncomeInr ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {sources?.clientPayments.count ?? 0} completed transactions
          </div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "overview", label: "All Income Summary" },
          { id: "certificates", label: `Certificate Income (${income?.recent.certificates.length ?? 0})` },
          { id: "career", label: `Career Guidance (${income?.recent.careerGuidance.length ?? 0})` },
          { id: "students", label: `Student Fees (${studentFeeData?.payments?.length ?? 0})` },
          { id: "client", label: `Client Payments (${payments.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as IncomeTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              activeTab === t.id
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-extrabold">Revenue Breakdown by Source</h2>
          {isIncomeLoading ? (
            <div className="text-xs text-slate-400">Loading income breakdown...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Income Source</th>
                    <th className="py-2.5 pr-4">Transactions</th>
                    <th className="py-2.5 pr-4">Gross</th>
                    <th className="py-2.5 pr-4">Refunds / Pending</th>
                    <th className="py-2.5 pr-4">Net Collected</th>
                    <th className="py-2.5 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 pr-4 font-bold text-blue-600">Certificate Generation</td>
                    <td className="py-3 pr-4">{sources?.certificates.count ?? 0}</td>
                    <td className="py-3 pr-4 font-mono">
                      ₹{(sources?.certificates.grossIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono text-rose-500">
                      -₹{(sources?.certificates.refundedInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono font-extrabold text-emerald-600">
                      ₹{(sources?.certificates.netIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href="/admin/certificates"
                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                      >
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-purple-600">Career Guidance</td>
                    <td className="py-3 pr-4">{sources?.careerGuidance.count ?? 0}</td>
                    <td className="py-3 pr-4 font-mono">
                      ₹{(sources?.careerGuidance.grossIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono text-rose-500">
                      -₹{(sources?.careerGuidance.refundedInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono font-extrabold text-emerald-600">
                      ₹{(sources?.careerGuidance.netIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href="/admin/career-assistance"
                        className="inline-flex items-center gap-1 text-purple-600 font-bold hover:underline"
                      >
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-emerald-600">Student Portal Fees</td>
                    <td className="py-3 pr-4">{sources?.studentFees.count ?? 0}</td>
                    <td className="py-3 pr-4 font-mono">
                      ₹{(sources?.studentFees.totalAssignedInr ?? 0).toLocaleString("en-IN")} (Assigned)
                    </td>
                    <td className="py-3 pr-4 font-mono text-amber-600">
                      Due: ₹{(sources?.studentFees.pendingDuesInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono font-extrabold text-emerald-600">
                      ₹{(sources?.studentFees.netIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href="/admin/students"
                        className="inline-flex items-center gap-1 text-emerald-600 font-bold hover:underline"
                      >
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold">Client &amp; Project Payments</td>
                    <td className="py-3 pr-4">{sources?.clientPayments.count ?? 0}</td>
                    <td className="py-3 pr-4 font-mono">
                      ₹{(sources?.clientPayments.netIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-400">₹0</td>
                    <td className="py-3 pr-4 font-mono font-extrabold text-emerald-600">
                      ₹{(sources?.clientPayments.netIncomeInr ?? 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => setActiveTab("client")}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold hover:underline"
                      >
                        View <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: CERTIFICATES */}
      {activeTab === "certificates" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Recent Certificate Payments</h2>
            <Link
              href="/admin/certificates"
              className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              Manage Certificates <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">App Ref</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Razorpay Payment ID</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(income?.recent.certificates || []).map((p: any) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4 font-mono font-bold">{p.applicationReference}</td>
                    <td className="py-3 pr-4">{p.applicantEmail}</td>
                    <td className="py-3 pr-4 font-mono">{p.razorpayPaymentId || "—"}</td>
                    <td className="py-3 pr-4 font-mono font-bold">
                      ₹{Math.round((p.amountPaise || 0) / 100).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 uppercase font-bold">{p.status}</td>
                    <td className="py-3 text-slate-500">
                      {new Date(p.capturedAt || p.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CAREER GUIDANCE */}
      {activeTab === "career" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Recent Career Guidance Payments</h2>
            <Link
              href="/admin/career-assistance"
              className="text-xs font-bold text-purple-600 hover:underline inline-flex items-center gap-1"
            >
              Manage Career Guidance <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Registration Ref</th>
                  <th className="py-2.5 pr-4">Payment ID</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(income?.recent.careerGuidance || []).map((p: any) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4 font-mono font-bold">{p.registrationReference}</td>
                    <td className="py-3 pr-4 font-mono">{p.razorpayPaymentId || "—"}</td>
                    <td className="py-3 pr-4 uppercase">{p.paymentMethod || "online"}</td>
                    <td className="py-3 pr-4 font-mono font-bold">
                      ₹{Number(p.amountInr || Math.round((p.amount || 0) / 100)).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 uppercase font-bold">{p.paymentStatus}</td>
                    <td className="py-3 text-slate-500">
                      {new Date(p.capturedAt || p.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: STUDENT FEES */}
      {activeTab === "students" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold">Student Fee Transactions</h2>
              <p className="text-[11px] text-slate-500">
                Razorpay: ₹{(sources?.studentFees.razorpayInr ?? 0).toLocaleString("en-IN")} • Manual: ₹
                {(sources?.studentFees.manualInr ?? 0).toLocaleString("en-IN")} • Pending Dues: ₹
                {(sources?.studentFees.pendingDuesInr ?? 0).toLocaleString("en-IN")}
              </p>
            </div>
            <Link
              href="/admin/students"
              className="text-xs font-bold text-emerald-600 hover:underline inline-flex items-center gap-1"
            >
              Manage Student Fees <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Student</th>
                  <th className="py-2.5 pr-4">Phase</th>
                  <th className="py-2.5 pr-4">Source / Ref</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Action / Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(studentFeeData?.payments || []).map((p: any) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4">
                      <div className="font-bold">{p.studentName}</div>
                      <div className="text-[10px] font-mono text-slate-500">{p.studentCode}</div>
                    </td>
                    <td className="py-3 pr-4">
                      Phase {p.phaseNumber}: {p.phaseTitle}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px]">
                      <div className="uppercase font-bold">{p.paymentSource}</div>
                      <div className="text-slate-500">
                        {p.razorpayPaymentId || p.referenceNumber || p.razorpayOrderId || "—"}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono font-bold">
                      ₹{Number(p.amountInr || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pr-4 uppercase font-bold">{p.status}</td>
                    <td className="py-3">
                      {p.paymentSource === "razorpay" &&
                      ["created", "pending", "authorized"].includes(p.status) ? (
                        <button
                          onClick={() => handleReconcileStudentPayment(p._id)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-[11px] hover:bg-blue-100"
                        >
                          Reconcile
                        </button>
                      ) : (
                        <span className="text-slate-500">
                          {new Date(p.capturedAt || p.createdAt).toLocaleString()}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CLIENT PAYMENTS */}
      {activeTab === "client" && (
        <AdminDataTable
          title="Client & Project Payment Transactions"
          description="Audit received client payments, transaction hashes, and invoice settlements."
          columns={columns}
          data={isLoading ? [] : payments}
          searchPlaceholder="Search payments..."
          actionButton={
            <button
              onClick={() => openDrawer()}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition-colors shadow-lg shadow-emerald-600/20"
            >
              <Plus className="w-4 h-4" />
              Record Payment
            </button>
          }
        />
      )}

      {/* Record / Edit Client Payment Drawer */}
      <AnimatePresence>
        {isDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40"
              onClick={() => setIsDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 w-full max-w-md bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col"
            >
              <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {editingPayment ? "Edit Payment" : "Record Payment"}
                    </h2>
                    <p className="text-xs text-slate-500">Log incoming client transaction</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Invoice
                    </label>
                    <select
                      required
                      value={formData.invoiceId}
                      onChange={(e) => setFormData({ ...formData, invoiceId: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                    >
                      <option value="">-- Select Invoice --</option>
                      {invoices.map((inv: any) => (
                        <option key={inv._id} value={inv._id}>
                          {inv.invoiceNumber} (₹{inv.totalAmount?.toLocaleString("en-IN")})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Transaction ID
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.transactionId}
                      onChange={(e) => setFormData({ ...formData, transactionId: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50 font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Client
                    </label>
                    <select
                      required
                      value={formData.clientId}
                      onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                    >
                      <option value="">-- Select Client --</option>
                      {clients.map((c: any) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Amount (₹)
                      </label>
                      <input
                        required
                        type="number"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Method
                      </label>
                      <select
                        required
                        value={formData.paymentMethod}
                        onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                      >
                        <option value="card">Card</option>
                        <option value="upi">UPI</option>
                        <option value="razorpay">Razorpay</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="cash">Cash</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Status
                    </label>
                    <select
                      required
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50"
                    >
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
                  >
                    {editingPayment ? "Save Changes" : "Record Payment"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
