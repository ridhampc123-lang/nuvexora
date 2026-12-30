"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Filter,
  GraduationCap,
  IndianRupee,
  Loader2,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { usePermissions } from "@/providers/access-provider";
import { useAuth } from "@/providers/auth-provider";
import {
  useCareerAssistanceDashboardQuery,
  useCareerAssistancePaymentsQuery,
  useCareerAssistanceRegistrationsQuery,
  useCareerAssistanceReportsQuery,
  useDeleteCareerAssistanceMutation,
  useInitiateRefundMutation,
  useUpdateUnpaidLeadStatusMutation,
} from "@/hooks/use-career-assistance-queries";
import { getCareerAssistanceErrorMessage } from "@/lib/api/career-assistance-api";
import {
  LEAD_FOLLOW_UP_LABELS,
  PAYMENT_STATUS_LABELS,
  UNPAID_LEAD_FOLLOW_UP_OPTIONS,
  WORKFLOW_STATUS_LABELS,
  type CareerAssistancePaymentRecord,
  type CareerAssistancePaymentStatus,
  type CareerAssistanceRegistrationItem,
  type GuidanceWorkflowStatus,
  type LeadFollowUpStatus,
} from "@/types/career-assistance";
import { CareerAssistanceFormBuilder } from "./career-assistance-form-builder";

type TabId =
  | "dashboard"
  | "all"
  | "paid"
  | "unpaid_leads"
  | "pending_payments"
  | "contact_pending"
  | "contacted"
  | "assessment"
  | "guidance_in_progress"
  | "completed"
  | "payments"
  | "reports"
  | "form_builder";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "dashboard", label: "Dashboard" },
  { id: "all", label: "All Registrations" },
  { id: "paid", label: "Paid Candidates" },
  { id: "unpaid_leads", label: "Unpaid & Partial Leads" },
  { id: "pending_payments", label: "Pending Payments" },
  { id: "contact_pending", label: "Contact Pending" },
  { id: "contacted", label: "Contacted Candidates" },
  { id: "assessment", label: "Assessment" },
  { id: "guidance_in_progress", label: "Guidance In Progress" },
  { id: "completed", label: "Completed" },
  { id: "payments", label: "Payment Records" },
  { id: "reports", label: "Reports" },
  { id: "form_builder", label: "Form & Steps" },
];

export function PaymentStatusBadge({ status }: { status: CareerAssistancePaymentStatus }) {
  const styles: Record<CareerAssistancePaymentStatus, string> = {
    NOT_STARTED: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    ORDER_CREATED: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    PAYMENT_PENDING: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    PAYMENT_FAILED: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    PAYMENT_VERIFIED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    REFUND_PENDING: "bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
    REFUNDED: "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
        styles[status] || styles.NOT_STARTED
      }`}
    >
      {PAYMENT_STATUS_LABELS[status] || status}
    </span>
  );
}

export function WorkflowStatusBadge({ status }: { status: GuidanceWorkflowStatus }) {
  const styles: Record<GuidanceWorkflowStatus, string> = {
    AWAITING_PAYMENT: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
    PAYMENT_VERIFIED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    NEW_REGISTRATION: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    CONTACT_PENDING: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    CONTACTED: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300",
    ASSESSMENT_PENDING: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    ASSESSMENT_COMPLETED: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    GUIDANCE_IN_PROGRESS: "bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200",
    GUIDANCE_COMPLETED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200",
    CLOSED: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
        styles[status] || styles.AWAITING_PAYMENT
      }`}
    >
      {WORKFLOW_STATUS_LABELS[status] || status}
    </span>
  );
}

export function CareerAssistanceHub() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { hasPermission, hasAnyPermission } = usePermissions();

  const isEmployeeWorkspace = pathname.startsWith("/employee/workspace/career_assistance");
  const baseProfilePath = isEmployeeWorkspace
    ? "/employee/workspace/career_assistance"
    : "/admin/career-assistance";

  const canViewCandidates = hasAnyPermission(
    "career_assistance.view_candidates",
    "career_assistance.view"
  );
  const canViewPayments = hasPermission("career_assistance.payment.view");
  const canEditForm = hasAnyPermission("career_assistance.edit", "career_assistance.create");
  const canExport = hasPermission("career_assistance.export");
  const canDelete = hasPermission("career_assistance.delete");
  const isAdminRole = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [workflowFilter, setWorkflowFilter] = useState("all");
  const [leadStatusFilter, setLeadStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [paymentStatusTabFilter, setPaymentStatusTabFilter] = useState("all");
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);

  const isRegistrationTab = ![
    "dashboard",
    "payments",
    "reports",
    "form_builder",
  ].includes(activeTab);

  const dashQuery = useCareerAssistanceDashboardQuery(true);
  const regQuery = useCareerAssistanceRegistrationsQuery(
    {
      view: activeTab,
      search: search.trim() || undefined,
      paymentStatus: paymentFilter,
      workflowStatus: workflowFilter,
      leadFollowUpStatus: leadStatusFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sortBy,
      sortOrder,
      page,
      limit: 15,
    },
    isRegistrationTab
  );

  const paymentsQuery = useCareerAssistancePaymentsQuery(
    {
      status: paymentStatusTabFilter,
      duplicatesOnly: duplicatesOnly ? "true" : "false",
      page: 1,
      limit: 50,
    },
    activeTab === "payments" && canViewPayments
  );

  const reportsQuery = useCareerAssistanceReportsQuery(activeTab === "reports");
  const refundMutation = useInitiateRefundMutation();
  const deleteMutation = useDeleteCareerAssistanceMutation();
  const leadStatusMutation = useUpdateUnpaidLeadStatusMutation();
  const canUpdateLeadStatus = hasAnyPermission("career_assistance.contact", "career_assistance.edit");

  const stats = dashQuery.data?.stats;
  const razorpayStatus = dashQuery.data?.razorpayStatus;
  const registrations: CareerAssistanceRegistrationItem[] = regQuery.data?.registrations || [];
  const pagination = regQuery.data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const payments: CareerAssistancePaymentRecord[] = paymentsQuery.data?.payments || [];

  const visibleTabs = useMemo(
    () =>
      TABS.filter((t) => {
        if (t.id === "payments" && !canViewPayments) return false;
        return true;
      }),
    [canViewPayments]
  );

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    setPage(1);
    setPaymentFilter("all");
    setWorkflowFilter("all");
    setLeadStatusFilter("all");
  };

  const handleQuickLeadStatusChange = async (id: string, status: LeadFollowUpStatus) => {
    try {
      await leadStatusMutation.mutateAsync({ id, leadFollowUpStatus: status });
      toast.success(`Lead follow-up status updated to ${LEAD_FOLLOW_UP_LABELS[status]}.`);
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to update lead status."));
    }
  };

  const handleExportExcel = () => {
    if (!registrations.length) {
      toast.info("No records in the current view to export.");
      return;
    }
    const rows = registrations.map((r) => ({
      Reference: r.registrationReference,
      FullName: r.fullName,
      Email: r.email,
      Phone: r.phone,
      City: r.city,
      State: r.state,
      Qualification: r.qualification,
      CareerStatus: r.careerStatus,
      DesiredRole: r.desiredRole,
      PaymentStatus: r.paymentStatus,
      WorkflowStatus: r.currentWorkflowStatus,
      RazorpayOrderId: r.razorpayOrderId || "",
      RazorpayPaymentId: r.razorpayPaymentId || "",
      AssignedMentor: r.assignedEmployeeId?.name || "Unassigned",
      RegisteredAt: new Date(r.createdAt).toLocaleString("en-IN"),
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Career Assistance");
    XLSX.writeFile(wb, `Softverra-career-assistance-${activeTab}-${Date.now()}.xlsx`);
    toast.success("Exported Career Assistance records to Excel.");
  };

  const handleRefund = async (payment: CareerAssistancePaymentRecord) => {
    const reason = window.prompt(
      `Enter refund reason for payment ${payment.razorpayPaymentId || payment.razorpayOrderId}:`,
      payment.isDuplicatePayment ? "Duplicate payment reconciliation refund" : "Candidate refund request approved"
    );
    if (!reason || reason.trim().length < 3) return;

    try {
      await refundMutation.mutateAsync({
        paymentId: payment._id,
        reason: reason.trim(),
        processViaRazorpay: true,
      });
      toast.success("Refund initiated via Razorpay and recorded.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to initiate refund."));
    }
  };

  const handleDeleteOrAnonymize = async (reg: CareerAssistanceRegistrationItem) => {
    const isPaid = reg.paymentStatus === "PAYMENT_VERIFIED";
    const confirmed = window.confirm(
      isPaid
        ? `This candidate (${reg.registrationReference}) has a verified payment. Anonymize personal data & delete resume while preserving financial reference?`
        : `Permanently delete unpaid draft ${reg.registrationReference}?`
    );
    if (!confirmed) return;

    try {
      await deleteMutation.mutateAsync({ id: reg._id, anonymize: isPaid });
      toast.success(isPaid ? "Candidate personal data anonymized." : "Unpaid draft deleted.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to remove record."));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
            <GraduationCap className="w-4 h-4" />
            <span>Career Assistance Management</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            ₹299 Career Assistance Program
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track verified ₹299 registrations, Razorpay payments, mentor assignments, assessments, and guidance workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {razorpayStatus && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                razorpayStatus.mode === "live"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300"
                  : razorpayStatus.mode === "test"
                  ? "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300"
                  : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Razorpay:{" "}
              {razorpayStatus.mode === "live"
                ? "Live Mode"
                : razorpayStatus.mode === "test"
                ? "Test Mode"
                : "Not Configured"}
            </span>
          )}

          <Link
            href="/career-assistance"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            <span>Public Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => {
              dashQuery.refetch();
              if (isRegistrationTab) regQuery.refetch();
              if (activeTab === "payments") paymentsQuery.refetch();
              if (activeTab === "reports") reportsQuery.refetch();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold hover:opacity-90 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 11-Section Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {visibleTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: DASHBOARD */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          {dashQuery.isLoading ? (
            <div className="py-16 text-center text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
              <span className="text-xs font-semibold">Loading live metrics from MongoDB...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Total Registrations",
                    value: stats?.totalRegistrations ?? 0,
                    icon: Users,
                    tone: "text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-200",
                    onClick: () => handleTabChange("all"),
                  },
                  {
                    label: "Verified Paid Registrations",
                    value: stats?.verifiedPaidRegistrations ?? 0,
                    icon: CheckCircle2,
                    tone: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300",
                    onClick: () => handleTabChange("paid"),
                  },
                  {
                    label: "Pending / Unpaid Leads",
                    value: (stats?.pendingPayments ?? 0) + (stats?.failedPayments ?? 0),
                    icon: Clock,
                    tone: "text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300",
                    onClick: () => handleTabChange("unpaid_leads"),
                  },
                  {
                    label: "Failed Payments",
                    value: stats?.failedPayments ?? 0,
                    icon: XCircle,
                    tone: "text-rose-700 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-300",
                    onClick: () => handleTabChange("pending_payments"),
                  },
                  {
                    label: "Contact Pending",
                    value: stats?.contactPending ?? 0,
                    icon: PhoneCall,
                    tone: "text-blue-700 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300",
                    onClick: () => handleTabChange("contact_pending"),
                  },
                  {
                    label: "Active Guidance Cases",
                    value: stats?.activeGuidanceCases ?? 0,
                    icon: GraduationCap,
                    tone: "text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300",
                    onClick: () => handleTabChange("guidance_in_progress"),
                  },
                  {
                    label: "Completed Cases",
                    value: stats?.completedCases ?? 0,
                    icon: ShieldCheck,
                    tone: "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300",
                    onClick: () => handleTabChange("completed"),
                  },
                  {
                    label: "Actual Revenue Collected",
                    value:
                      stats?.actualRevenueInr !== null && stats?.actualRevenueInr !== undefined
                        ? `₹${stats.actualRevenueInr.toLocaleString("en-IN")}`
                        : "Restricted",
                    icon: IndianRupee,
                    tone: "text-emerald-800 bg-emerald-100 dark:bg-emerald-900/60 dark:text-emerald-200",
                    onClick: () => (canViewPayments ? handleTabChange("payments") : undefined),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={card.onClick}
                      className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:border-blue-400 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          {card.label}
                        </span>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.tone}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-3 font-mono">
                        {card.value}
                      </div>
                    </button>
                  );
                })}
              </div>

              {(stats?.duplicateFlaggedCount || 0) > 0 && canViewPayments && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-sm text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                    <span>
                      <strong>{stats?.duplicateFlaggedCount}</strong> registration(s) have duplicate
                      payment captures flagged for reconciliation/refund review.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDuplicatesOnly(true);
                      handleTabChange("payments");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Review Duplicates
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* SECTIONS 2–9: CANDIDATE TABLES */}
      {isRegistrationTab && (
        <div className="space-y-4">
          {activeTab === "unpaid_leads" && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-extrabold text-amber-950 dark:text-amber-200">
                  Unpaid &amp; Partial Drop-Off Leads (Separate from Paid Candidates)
                </p>
                <p className="text-amber-800 dark:text-amber-300">
                  Candidates who filled partial or full steps without completing payment appear here.
                  Contact them via WhatsApp/Call/Email to explain the program and track follow-up status.
                </p>
              </div>
            </div>
          )}

          {/* Filters Toolbar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference, name, email, phone, role..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="all">All Payment States</option>
                <option value="PAYMENT_VERIFIED">Payment Verified</option>
                <option value="ORDER_CREATED">Order Created</option>
                <option value="PAYMENT_PENDING">Payment Pending</option>
                <option value="PAYMENT_FAILED">Payment Failed</option>
                <option value="NOT_STARTED">Draft (Not Started)</option>
                <option value="REFUNDED">Refunded</option>
              </select>

              <select
                value={workflowFilter}
                onChange={(e) => {
                  setWorkflowFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="all">All Guidance Stages</option>
                {Object.entries(WORKFLOW_STATUS_LABELS).map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                ))}
              </select>

              {activeTab === "unpaid_leads" && (
                <select
                  value={leadStatusFilter}
                  onChange={(e) => {
                    setLeadStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="all">All Lead Follow-Up Statuses</option>
                  {UNPAID_LEAD_FOLLOW_UP_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {LEAD_FOLLOW_UP_LABELS[st]}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                title="From Date"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                title="To Date"
              />
            </div>

            {canExport && (
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
            )}
          </div>

          {/* Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            {regQuery.isLoading ? (
              <div className="py-16 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                <span className="text-xs">Loading candidate registrations...</span>
              </div>
            ) : registrations.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-sm">
                No Career Assistance registrations match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy("fullName");
                            setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
                          }}
                          className="inline-flex items-center gap-1 cursor-pointer"
                        >
                          Candidate <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">Desired Role & Progress</th>
                      <th className="py-3 px-4">Payment Status</th>
                      <th className="py-3 px-4">
                        {activeTab === "unpaid_leads" ? "Lead Follow-Up Status" : "Guidance Status"}
                      </th>
                      <th className="py-3 px-4">Assigned Mentor</th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSortBy("createdAt");
                            setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
                          }}
                          className="inline-flex items-center gap-1 cursor-pointer"
                        >
                          Date <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {registrations.map((reg) => (
                      <tr
                        key={reg._id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {reg.registrationReference}
                          {reg.duplicatePaymentFlag && (
                            <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px]">
                              DUP PAY
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {reg.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {reg.email} · {reg.phone}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {reg.desiredRole || <span className="text-slate-400 italic">Not selected yet</span>}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {reg.careerStatus}
                            {reg.paymentStatus !== "PAYMENT_VERIFIED" && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                                Step {reg.lastCompletedStep || 1}: {reg.lastStepTitle || "Basic Details"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <PaymentStatusBadge status={reg.paymentStatus} />
                        </td>
                        <td className="py-3 px-4">
                          {activeTab === "unpaid_leads" && reg.paymentStatus !== "PAYMENT_VERIFIED" ? (
                            canUpdateLeadStatus ? (
                              <select
                                value={reg.leadFollowUpStatus || "NEW_LEAD"}
                                onChange={(e) =>
                                  handleQuickLeadStatusChange(
                                    reg._id,
                                    e.target.value as LeadFollowUpStatus
                                  )
                                }
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold"
                              >
                                {UNPAID_LEAD_FOLLOW_UP_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {LEAD_FOLLOW_UP_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                                {LEAD_FOLLOW_UP_LABELS[reg.leadFollowUpStatus || "NEW_LEAD"]}
                              </span>
                            )
                          ) : (
                            <WorkflowStatusBadge status={reg.currentWorkflowStatus} />
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {reg.assignedEmployeeId ? (
                            <div>
                              <div className="font-semibold">{reg.assignedEmployeeId.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {reg.assignedEmployeeId.designation}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {new Date(reg.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          {reg.paymentStatus !== "PAYMENT_VERIFIED" && reg.phone && (
                            <a
                              href={`https://wa.me/${
                                reg.phone.replace(/\D/g, "").length === 10
                                  ? `91${reg.phone.replace(/\D/g, "")}`
                                  : reg.phone.replace(/\D/g, "")
                              }?text=${encodeURIComponent(
                                `Hello ${reg.fullName}, this is Softverra Technologies regarding your Career Assistance registration (${reg.registrationReference}). Let us know if you need any help completing your registration.`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Message on WhatsApp"
                              className="inline-flex items-center p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {canViewCandidates && (
                            <Link
                              href={`${baseProfilePath}/${reg._id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold text-[11px] hover:bg-blue-500"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </Link>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteOrAnonymize(reg)}
                              title={
                                reg.paymentStatus === "PAYMENT_VERIFIED"
                                  ? "Anonymize Personal Data"
                                  : "Delete Draft"
                              }
                              className="inline-flex items-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 10: PAYMENT RECORDS */}
      {activeTab === "payments" && canViewPayments && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex items-center gap-3 text-xs">
              <CreditCard className="w-4 h-4 text-blue-600" />
              <select
                value={paymentStatusTabFilter}
                onChange={(e) => setPaymentStatusTabFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="all">All Payment Records</option>
                <option value="PAYMENT_VERIFIED">Verified & Captured</option>
                <option value="ORDER_CREATED">Order Created</option>
                <option value="PAYMENT_PENDING">Pending</option>
                <option value="PAYMENT_FAILED">Failed</option>
                <option value="REFUND_PENDING">Refund Pending</option>
                <option value="REFUNDED">Refunded</option>
              </select>

              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={duplicatesOnly}
                  onChange={(e) => setDuplicatesOnly(e.target.checked)}
                />
                <span>Duplicate Captures Only</span>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            {paymentsQuery.isLoading ? (
              <div className="py-12 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
              </div>
            ) : payments.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No payment records found.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 uppercase text-[10px] font-bold">
                    <th className="py-3 px-4">Registration Ref</th>
                    <th className="py-3 px-4">Razorpay Order / Payment ID</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Captured At</th>
                    <th className="py-3 px-4 text-right">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => {
                    const regObj =
                      typeof p.registrationId === "object" ? p.registrationId : null;
                    return (
                      <tr key={p._id}>
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-blue-600">
                            {p.registrationReference}
                          </div>
                          {regObj && (
                            <div className="text-[11px] text-slate-500">
                              {regObj.fullName} · {regObj.email}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          <div>Order: {p.razorpayOrderId}</div>
                          <div className="text-slate-500">
                            Pay: {p.razorpayPaymentId || "—"}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold">
                          ₹{p.amountInr} {p.currency}
                        </td>
                        <td className="py-3 px-4">
                          <PaymentStatusBadge status={p.paymentStatus} />
                          {p.isDuplicatePayment && (
                            <span className="ml-1.5 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Duplicate
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                          <div>{p.signatureVerified ? "Signature Verified" : "Unverified"}</div>
                          <div className="text-[10px]">{p.verificationMethod || "—"}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {p.capturedAt
                            ? new Date(p.capturedAt).toLocaleString("en-IN")
                            : "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isAdminRole &&
                            p.paymentStatus === "PAYMENT_VERIFIED" &&
                            p.razorpayPaymentId && (
                              <button
                                type="button"
                                onClick={() => handleRefund(p)}
                                disabled={refundMutation.isPending}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Refund
                              </button>
                            )}
                          {p.refundId && (
                            <span className="text-[10px] font-mono text-purple-600 block mt-1">
                              Refund: {p.refundId}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* SECTION 11: REPORTS */}
      {activeTab === "reports" && (
        <div className="space-y-6">
          {reportsQuery.isLoading ? (
            <div className="py-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <BarChart3 className="w-4 h-4 text-blue-600" />
                  <span>Workflow Distribution</span>
                </div>
                <div className="space-y-2.5">
                  {(reportsQuery.data?.byWorkflowStatus || []).map((row: any) => (
                    <div
                      key={row._id}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800"
                    >
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {WORKFLOW_STATUS_LABELS[row._id as GuidanceWorkflowStatus] || row._id}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Top Career Challenges (Verified Candidates)</span>
                </div>
                <div className="space-y-2.5">
                  {(reportsQuery.data?.topChallenges || []).length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No verified candidate challenge data recorded yet.
                    </p>
                  ) : (
                    (reportsQuery.data?.topChallenges || []).map((row: any) => (
                      <div
                        key={row._id}
                        className="flex items-center justify-between gap-4 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800"
                      >
                        <span className="text-slate-700 dark:text-slate-300">{row._id}</span>
                        <span className="font-mono font-bold text-blue-600 shrink-0">
                          {row.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Candidate Career Status Breakdown
                </h3>
                <div className="space-y-2">
                  {(reportsQuery.data?.byCareerStatus || []).map((row: any) => (
                    <div key={row._id} className="flex items-center justify-between text-xs py-1">
                      <span className="text-slate-600 dark:text-slate-400">{row._id}</span>
                      <span className="font-mono font-bold">{row.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Payment Status Breakdown
                </h3>
                <div className="space-y-2">
                  {(reportsQuery.data?.byPaymentStatus || []).map((row: any) => (
                    <div key={row._id} className="flex items-center justify-between text-xs py-1">
                      <PaymentStatusBadge status={row._id} />
                      <span className="font-mono font-bold">{row.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {/* SECTION 12: DYNAMIC FORM & STEP BUILDER */}
      {activeTab === "form_builder" && (
        <CareerAssistanceFormBuilder canEdit={canEditForm} />
      )}
    </div>
  );
}
