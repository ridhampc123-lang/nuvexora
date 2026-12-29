"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { certificateApi } from "@/lib/api/certificate-api";
import { Button } from "@/components/ui/button";

type TabId = "overview" | "applications" | "payments" | "config" | "corrections" | "audit";

export default function AdminCertificatesPage() {
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState<any>(null);
  const [financials, setFinancials] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [auditData, setAuditData] = useState<any>({ auditLogs: [], webhookEvents: [] });

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Quick creation states
  const [newCat, setNewCat] = useState({
    name: "",
    code: "",
    description: "",
    issuanceBasis: "",
    allowsInstantIssuance: true,
    requiresEligibilityVerification: false,
  });
  const [newSvc, setNewSvc] = useState({
    categoryId: "",
    title: "",
    code: "",
    courseName: "",
    description: "",
    durationLabel: "4 Weeks",
    durationDays: 28,
    priceInr: 299,
    instantIssuance: true,
  });
  const [newTpl, setNewTpl] = useState({
    name: "",
    signatoryName: "",
    signatoryTitle: "Nuvexora Technologies",
    headerTitle: "CERTIFICATE",
    subtitle: "OF COMPLETION & ACHIEVEMENT",
    bodyTemplate:
      "This is to certify that {{recipientName}} has successfully completed {{courseName}} ({{durationLabel}}) under Nuvexora Technologies.",
    primaryColor: "#0F172A",
    accentColor: "#1D4ED8",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, f, apps, pays, cats, svcs, tpls, trms, corrs, aud] = await Promise.all([
        certificateApi.getAdminDashboard(),
        certificateApi.getAdminFinancialReports(),
        certificateApi.listAdminApplications({ search, status: statusFilter }),
        certificateApi.listAdminPayments(),
        certificateApi.listAdminCategories(),
        certificateApi.listAdminServices(),
        certificateApi.listAdminTemplates(),
        certificateApi.listAdminTerms(),
        certificateApi.listAdminCorrectionRequests(),
        certificateApi.listAdminAuditLogs(),
      ]);
      setStats(s);
      setFinancials(f);
      setApplications(apps?.applications || []);
      setPayments(pays?.payments || []);
      setCategories(cats || []);
      setServices(svcs || []);
      setTemplates(tpls || []);
      setTerms(trms || []);
      setCorrections(corrs || []);
      setAuditData(aud || { auditLogs: [], webhookEvents: [] });
      if (!newSvc.categoryId && cats?.length > 0) {
        setNewSvc((prev) => ({ ...prev, categoryId: cats[0]._id }));
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load certificate admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSearchApps = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await certificateApi.listAdminApplications({ search, status: statusFilter });
    setApplications(res?.applications || []);
  };

  const handleIssueOrRegenerate = async (applicationId: string, force = false) => {
    try {
      await certificateApi.adminIssueOrRegenerate(applicationId, force);
      toast.success(force ? "Certificate regenerated!" : "Certificate issued!");
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to issue certificate.");
    }
  };

  const handleRevoke = async (certificateId: string) => {
    const reason = window.prompt("Enter mandatory revocation reason (min 5 chars):");
    if (!reason || reason.trim().length < 5) return;
    try {
      await certificateApi.adminRevokeCertificate(certificateId, reason.trim());
      toast.success("Certificate revoked.");
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to revoke certificate.");
    }
  };

  const handleRefund = async (paymentId: string) => {
    const reason = window.prompt("Enter refund reason (min 5 chars):");
    if (!reason || reason.trim().length < 5) return;
    try {
      await certificateApi.initiateAdminRefund(paymentId, reason.trim());
      toast.success("Refund initiated successfully.");
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Refund failed.");
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await certificateApi.createAdminCategory(newCat);
      toast.success("Category created.");
      setNewCat({
        name: "",
        code: "",
        description: "",
        issuanceBasis: "",
        allowsInstantIssuance: true,
        requiresEligibilityVerification: false,
      });
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create category.");
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await certificateApi.createAdminService({
        categoryId: newSvc.categoryId,
        title: newSvc.title,
        code: newSvc.code,
        courseName: newSvc.courseName,
        description: newSvc.description,
        durations: [
          {
            label: newSvc.durationLabel,
            days: Number(newSvc.durationDays),
            priceInr: Number(newSvc.priceInr),
            pricePaise: Math.round(Number(newSvc.priceInr) * 100),
            isActive: true,
          },
        ],
        instantIssuance: newSvc.instantIssuance,
      });
      toast.success("Certificate service created.");
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create service.");
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await certificateApi.createAdminTemplate(newTpl);
      toast.success("Template & Signatory saved.");
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create template.");
    }
  };

  const handleReviewCorrection = async (id: string, status: "approved" | "rejected") => {
    const notes = window.prompt(`Review notes for ${status}:`) || "";
    try {
      await certificateApi.reviewAdminCorrectionRequest(id, status, notes);
      toast.success(`Correction request ${status}.`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to review correction.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-blue-600" />
            Certificate Generation &amp; Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure services &amp; pricing, manage applications, instant PDFs, Razorpay finances, and revocations.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() =>
              certificateApi.downloadAuthenticatedFile(
                "/admin/certificates/reports/export",
                `nuvexora-certificates-${Date.now()}.xlsx`
              )
            }
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export Excel
          </Button>
          <Button size="sm" variant="outline" onClick={loadAll} className="gap-1.5">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "overview", label: "Overview & Revenue" },
          { id: "applications", label: `Applications (${applications.length})` },
          { id: "payments", label: `Payments (${payments.length})` },
          { id: "config", label: "Services, Pricing & Templates" },
          { id: "corrections", label: `Corrections (${corrections.filter((c) => c.status === "pending").length})` },
          { id: "audit", label: "Audit & Webhooks" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as TabId)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              tab === t.id
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-16 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
        </div>
      ) : (
        <>
          {tab === "overview" && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Total Applications", value: stats.totalApplications },
                  { label: "Certificates Issued", value: stats.totalCertificatesIssued },
                  { label: "Pending Applications", value: stats.pendingApplications },
                  { label: "Generation Failures", value: stats.generationFailures },
                  { label: "Successful Payments", value: stats.successfulPayments },
                  { label: "Failed Payments", value: stats.failedPayments },
                  { label: "Gross Revenue", value: `₹${stats.grossRevenueInr}` },
                  { label: "Net Revenue (After Refunds)", value: `₹${stats.netRevenueInr}` },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm"
                  >
                    <div className="text-[11px] font-bold uppercase text-slate-500">{k.label}</div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>

              {financials && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
                    <h3 className="text-sm font-bold mb-3">Revenue by Category</h3>
                    <div className="space-y-2 text-xs">
                      {financials.byCategory?.map((row: any) => (
                        <div key={row._id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="font-medium">{row._id || "Uncategorized"} ({row.count})</span>
                          <span className="font-bold">₹{Math.round(row.totalPaise / 100)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
                    <h3 className="text-sm font-bold mb-3">Revenue by Duration</h3>
                    <div className="space-y-2 text-xs">
                      {financials.byDuration?.map((row: any) => (
                        <div key={row._id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="font-medium">{row._id} ({row.count})</span>
                          <span className="font-bold">₹{Math.round(row.totalPaise / 100)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "applications" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <form onSubmit={handleSearchApps} className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, app ref, or cert ID..."
                  className="flex-1 min-w-[220px] rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs bg-transparent"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs bg-transparent"
                >
                  <option value="">All Statuses</option>
                  <option value="issued">Issued</option>
                  <option value="paid">Paid (Pending Issuance)</option>
                  <option value="generation_failed">Generation Failed</option>
                  <option value="payment_pending">Payment Pending</option>
                  <option value="revoked">Revoked</option>
                </select>
                <Button type="submit" size="sm" className="gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  Filter
                </Button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                      <th className="py-2.5 pr-4">App Ref</th>
                      <th className="py-2.5 pr-4">Applicant</th>
                      <th className="py-2.5 pr-4">Program</th>
                      <th className="py-2.5 pr-4">Fee</th>
                      <th className="py-2.5 pr-4">Payment</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Certificate</th>
                      <th className="py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {applications.map((a) => (
                      <tr key={a._id}>
                        <td className="py-3 pr-4 font-mono font-bold">{a.applicationReference}</td>
                        <td className="py-3 pr-4">
                          <div className="font-semibold">{a.fullName}</div>
                          <div className="text-[11px] text-slate-500">{a.email}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div>{a.courseName}</div>
                          <div className="text-[11px] text-slate-500">{a.durationLabel}</div>
                        </td>
                        <td className="py-3 pr-4 font-bold">
                          ₹{Math.round((a.priceSnapshot?.totalPaise || 0) / 100)}
                        </td>
                        <td className="py-3 pr-4 uppercase font-semibold">{a.paymentStatus}</td>
                        <td className="py-3 pr-4 uppercase font-semibold">{a.status}</td>
                        <td className="py-3 pr-4 font-mono">
                          {a.certificateId?.certificateNumber || "—"}
                        </td>
                        <td className="py-3 flex flex-wrap gap-1.5">
                          {a.paymentStatus === "captured" && !a.certificateId && (
                            <Button
                              size="sm"
                              onClick={() => handleIssueOrRegenerate(a._id, false)}
                              className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              Issue PDF
                            </Button>
                          )}
                          {a.certificateId && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1"
                                onClick={() =>
                                  certificateApi.downloadAuthenticatedFile(
                                    `/admin/certificates/issued/${encodeURIComponent(a.certificateId._id)}/download`,
                                    `${a.certificateId.certificateNumber || "certificate"}.pdf`
                                  )
                                }
                              >
                                <Download className="w-3 h-3" /> PDF
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => handleIssueOrRegenerate(a._id, true)}
                              >
                                Regenerate
                              </Button>
                              {a.certificateId.status !== "revoked" && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 text-[11px]"
                                  onClick={() => handleRevoke(a.certificateId._id)}
                                >
                                  Revoke
                                </Button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "payments" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">App Ref</th>
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Payment ID</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Verification</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td className="py-3 pr-4 font-mono font-semibold">{p.applicationReference}</td>
                      <td className="py-3 pr-4 font-mono">{p.razorpayOrderId}</td>
                      <td className="py-3 pr-4 font-mono">{p.razorpayPaymentId || "—"}</td>
                      <td className="py-3 pr-4 font-bold">₹{Math.round(p.amountPaise / 100)}</td>
                      <td className="py-3 pr-4 uppercase font-semibold">{p.status}</td>
                      <td className="py-3 pr-4 uppercase">{p.verificationStatus}</td>
                      <td className="py-3 flex gap-1.5">
                        {["captured", "partially_refunded"].includes(p.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => handleRefund(p._id)}
                          >
                            Refund
                          </Button>
                        )}
                        {!["captured", "refunded", "partially_refunded"].includes(p.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={async () => {
                              try {
                                const res = await certificateApi.reconcileAdminPayment(p._id);
                                toast.success(
                                  res?.reconciled
                                    ? "Payment reconciled with Razorpay!"
                                    : "Checked Razorpay: no capture found yet."
                                );
                                loadAll();
                              } catch (err: any) {
                                toast.error(err?.response?.data?.message || "Reconciliation failed.");
                              }
                            }}
                          >
                            Reconcile
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "config" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Create Category */}
              <form
                onSubmit={handleCreateCategory}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-blue-600" /> Create Certificate Category
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Category Name"
                    value={newCat.name}
                    onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                  <input
                    required
                    placeholder="Code (e.g., TRN)"
                    value={newCat.code}
                    onChange={(e) => setNewCat({ ...newCat, code: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent uppercase"
                  />
                </div>
                <input
                  required
                  placeholder="Description"
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                />
                <input
                  required
                  placeholder="Basis for Issuance"
                  value={newCat.issuanceBasis}
                  onChange={(e) => setNewCat({ ...newCat, issuanceBasis: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                />
                <Button type="submit" size="sm">Create Category</Button>
              </form>

              {/* Create Service */}
              <form
                onSubmit={handleCreateService}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Settings className="w-4 h-4 text-blue-600" /> Create Certificate Service &amp; Pricing
                </h3>
                <select
                  value={newSvc.categoryId}
                  onChange={(e) => setNewSvc({ ...newSvc, categoryId: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Service Title"
                    value={newSvc.title}
                    onChange={(e) => setNewSvc({ ...newSvc, title: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                  <input
                    required
                    placeholder="Code (e.g., AI-02)"
                    value={newSvc.code}
                    onChange={(e) => setNewSvc({ ...newSvc, code: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent uppercase"
                  />
                </div>
                <input
                  required
                  placeholder="Course / Program Name"
                  value={newSvc.courseName}
                  onChange={(e) => setNewSvc({ ...newSvc, courseName: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                />
                <input
                  required
                  placeholder="Service Description"
                  value={newSvc.description}
                  onChange={(e) => setNewSvc({ ...newSvc, description: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Duration Label"
                    value={newSvc.durationLabel}
                    onChange={(e) => setNewSvc({ ...newSvc, durationLabel: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Days"
                    value={newSvc.durationDays}
                    onChange={(e) => setNewSvc({ ...newSvc, durationDays: Number(e.target.value) })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Price (INR)"
                    value={newSvc.priceInr}
                    onChange={(e) => setNewSvc({ ...newSvc, priceInr: Number(e.target.value) })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                </div>
                <Button type="submit" size="sm">Create Service</Button>
              </form>

              {/* Create Template & Signatory */}
              <form
                onSubmit={handleCreateTemplate}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold">Configure Certificate Template &amp; Signatory</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Template Name"
                    value={newTpl.name}
                    onChange={(e) => setNewTpl({ ...newTpl, name: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                  <input
                    required
                    placeholder="Authorized Signatory Name"
                    value={newTpl.signatoryName}
                    onChange={(e) => setNewTpl({ ...newTpl, signatoryName: e.target.value })}
                    className="rounded-lg border px-3 py-2 text-xs bg-transparent"
                  />
                </div>
                <input
                  required
                  placeholder="Signatory Title"
                  value={newTpl.signatoryTitle}
                  onChange={(e) => setNewTpl({ ...newTpl, signatoryTitle: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-transparent"
                />
                <Button type="submit" size="sm">Save Template</Button>
              </form>

              {/* Active Services List */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-bold">Configured Services ({services.length})</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {services.map((s) => (
                    <div key={s._id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="font-bold">{s.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.durations?.map((d: any) => `${d.label}: ₹${d.priceInr}`).join(" | ")}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={async () => {
                          await certificateApi.updateAdminService(s._id, { isActive: !s.isActive });
                          loadAll();
                        }}
                      >
                        {s.isActive ? "Active" : "Inactive"}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "corrections" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              {corrections.length === 0 ? (
                <p className="text-xs text-slate-500">No correction requests found.</p>
              ) : (
                corrections.map((c) => (
                  <div key={c._id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-mono font-bold">{c.certificateNumber}</div>
                      <div className="text-slate-600 mt-0.5">Reason: {c.reason}</div>
                      {c.requestedFields?.recipientName && (
                        <div className="text-blue-600 mt-0.5">
                          Requested Name: <strong>{c.requestedFields.recipientName}</strong>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                        {c.status}
                      </span>
                      {c.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => handleReviewCorrection(c._id, "approved")}>
                            Approve &amp; Regenerate
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleReviewCorrection(c._id, "rejected")}>
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "audit" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                Recent Certificate Audit Logs
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
                {auditData.auditLogs?.map((log: any) => (
                  <div key={log._id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex justify-between gap-4">
                    <div>
                      <span className="font-mono font-bold text-blue-600">{log.action}</span>
                      <span className="ml-2 text-slate-700 dark:text-slate-300">{log.description}</span>
                    </div>
                    <div className="text-slate-400 shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
