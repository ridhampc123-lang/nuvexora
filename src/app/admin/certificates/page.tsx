"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  History,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Pencil,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { certificateApi } from "@/lib/api/certificate-api";
import { Button } from "@/components/ui/button";
import {
  AdminDirectCertificatePanel,
  ShareableLinksPanel,
} from "@/components/certificates/admin-internship-and-direct-cert";
import { internshipOfferApi, type InternshipOfferRecord } from "@/lib/api/internship-offer-api";

type TabId =
  | "create-certificate"
  | "overview"
  | "applications"
  | "payments"
  | "config"
  | "corrections"
  | "audit";

export default function AdminCertificatesPage() {
  const [tab, setTab] = useState<TabId>("create-certificate");
  const [prefillOffer, setPrefillOffer] = useState<InternshipOfferRecord | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const offerId = params.get("offerId");
    if (offerId) {
      internshipOfferApi
        .listAdminOffers()
        .then((offers) => {
          const found = offers.find((o) => o._id === offerId);
          if (found) {
            setPrefillOffer(found);
            setTab("create-certificate");
          }
        })
        .catch(() => {});
    }
  }, []);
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
  const [selectedApp, setSelectedApp] = useState<any>(null);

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
    durations: [
      { label: "4 Weeks", days: 28, priceInr: 299, isActive: true },
    ],
    instantIssuance: true,
  });
  const [editingService, setEditingService] = useState<any | null>(null);
  const [savingServiceEdit, setSavingServiceEdit] = useState(false);
  const [newTpl, setNewTpl] = useState({
    name: "",
    signatoryName: "",
    signatoryTitle: "Softverra Technologies",
    headerTitle: "CERTIFICATE",
    subtitle: "OF COMPLETION & ACHIEVEMENT",
    bodyTemplate:
      "This is to certify that {{recipientName}} has successfully completed {{courseName}} ({{durationLabel}}) under Softverra Technologies.",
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
    const cleanedDurations = newSvc.durations
      .filter((d) => d.label.trim() && Number(d.days) >= 1 && Number(d.priceInr) >= 0)
      .map((d) => ({
        label: d.label.trim(),
        days: Math.max(1, Math.round(Number(d.days))),
        priceInr: Math.max(0, Number(d.priceInr)),
        pricePaise: Math.max(0, Math.round(Number(d.priceInr) * 100)),
        isActive: d.isActive !== false,
      }));
    if (cleanedDurations.length === 0) {
      toast.error("Add at least one valid duration with days and price.");
      return;
    }
    try {
      await certificateApi.createAdminService({
        categoryId: newSvc.categoryId,
        title: newSvc.title,
        code: newSvc.code,
        courseName: newSvc.courseName,
        description: newSvc.description,
        durations: cleanedDurations,
        instantIssuance: newSvc.instantIssuance,
      });
      toast.success("Certificate service created with all duration prices.");
      setNewSvc((prev) => ({
        ...prev,
        title: "",
        code: "",
        courseName: "",
        description: "",
        durations: [{ label: "4 Weeks", days: 28, priceInr: 299, isActive: true }],
      }));
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create service.");
    }
  };

  const handleSaveEditedService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    const cleanedDurations = (editingService.durations || [])
      .filter((d: any) => String(d.label || "").trim() && Number(d.days) >= 1 && Number(d.priceInr) >= 0)
      .map((d: any) => ({
        label: String(d.label).trim(),
        days: Math.max(1, Math.round(Number(d.days))),
        priceInr: Math.max(0, Number(d.priceInr)),
        pricePaise: Math.max(0, Math.round(Number(d.priceInr) * 100)),
        isActive: d.isActive !== false,
      }));
    if (cleanedDurations.length === 0) {
      toast.error("Service must have at least one valid duration.");
      return;
    }
    setSavingServiceEdit(true);
    try {
      await certificateApi.updateAdminService(editingService._id, {
        title: editingService.title,
        code: editingService.code,
        courseName: editingService.courseName,
        description: editingService.description,
        durations: cleanedDurations,
        isActive: editingService.isActive,
      });
      toast.success("Service durations & pricing updated!");
      setEditingService(null);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update service.");
    } finally {
      setSavingServiceEdit(false);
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
                `Softverra-certificates-${Date.now()}.xlsx`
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

      {/* Shareable Direct Portal Links */}
      <ShareableLinksPanel />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "create-certificate", label: "Create Certificate (Direct)" },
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
          {tab === "create-certificate" && (
            <AdminDirectCertificatePanel
              prefillOffer={prefillOffer}
              onClearPrefill={() => setPrefillOffer(null)}
            />
          )}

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
                  placeholder="Search name, email, mobile, app ref, or cert ID..."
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
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{a.mobile || "—"}</span>
                          </div>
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
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1"
                            onClick={() => setSelectedApp(a)}
                          >
                            <Eye className="w-3 h-3" /> Details
                          </Button>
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
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                        Durations &amp; Pricing ({newSvc.durations.length})
                      </div>
                      <p className="text-[10px] text-slate-400">
                        <strong>Days</strong> = total calendar days (4 Weeks = 28, 6 Weeks = 42, 8 Weeks = 56).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setNewSvc((prev) => ({
                          ...prev,
                          durations: [
                            ...prev.durations,
                            { label: "6 Weeks", days: 42, priceInr: 499, isActive: true },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-[11px] font-bold hover:bg-blue-100"
                    >
                      <Plus className="w-3 h-3" /> Add Duration
                    </button>
                  </div>

                  {/* Quick presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "4 Weeks", days: 28, priceInr: 299 },
                      { label: "6 Weeks", days: 42, priceInr: 499 },
                      { label: "8 Weeks", days: 56, priceInr: 699 },
                      { label: "12 Weeks", days: 84, priceInr: 999 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          if (newSvc.durations.some((d) => d.label.toLowerCase() === preset.label.toLowerCase())) {
                            return;
                          }
                          setNewSvc((prev) => ({
                            ...prev,
                            durations: [...prev.durations, { ...preset, isActive: true }],
                          }));
                        }}
                        className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        + {preset.label} ({preset.days}d)
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-400 px-1">
                    <span className="col-span-5">Duration Label</span>
                    <span className="col-span-3">Days (e.g. 28)</span>
                    <span className="col-span-3">Price (₹ INR)</span>
                    <span className="col-span-1"></span>
                  </div>
                  {newSvc.durations.map((dur, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        required
                        placeholder="e.g., 4 Weeks"
                        value={dur.label}
                        onChange={(e) => {
                          const next = [...newSvc.durations];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setNewSvc({ ...newSvc, durations: next });
                        }}
                        className="col-span-5 rounded-lg border px-2.5 py-2 text-xs bg-transparent"
                      />
                      <input
                        required
                        type="number"
                        min={1}
                        placeholder="Days"
                        title="Total days for this duration (4 Weeks = 28, 6 Weeks = 42, 8 Weeks = 56)"
                        value={dur.days}
                        onChange={(e) => {
                          const next = [...newSvc.durations];
                          next[idx] = { ...next[idx], days: Number(e.target.value) };
                          setNewSvc({ ...newSvc, durations: next });
                        }}
                        className="col-span-3 rounded-lg border px-2.5 py-2 text-xs bg-transparent font-mono"
                      />
                      <input
                        required
                        type="number"
                        min={0}
                        placeholder="₹ INR"
                        value={dur.priceInr}
                        onChange={(e) => {
                          const next = [...newSvc.durations];
                          next[idx] = { ...next[idx], priceInr: Number(e.target.value) };
                          setNewSvc({ ...newSvc, durations: next });
                        }}
                        className="col-span-3 rounded-lg border px-2.5 py-2 text-xs bg-transparent font-mono font-bold"
                      />
                      <button
                        type="button"
                        disabled={newSvc.durations.length <= 1}
                        onClick={() =>
                          setNewSvc({
                            ...newSvc,
                            durations: newSvc.durations.filter((_, i) => i !== idx),
                          })
                        }
                        className="col-span-1 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 flex items-center justify-center"
                        title="Remove duration"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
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
                <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                  {services.map((s) => (
                    <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold flex items-center gap-2">
                          <span>{s.title}</span>
                          <span className="text-[10px] font-mono text-slate-400">{s.code}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {(s.durations || []).map((d: any, i: number) => (
                            <span
                              key={i}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold font-mono border ${
                                d.isActive !== false
                                  ? "bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/60"
                                  : "bg-slate-100 text-slate-400 border-slate-200 line-through"
                              }`}
                            >
                              {d.label} ({d.days}d): ₹{d.priceInr}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1"
                          onClick={() =>
                            setEditingService({
                              ...s,
                              durations: (s.durations || []).map((d: any) => ({
                                label: d.label,
                                days: d.days,
                                priceInr: d.priceInr,
                                isActive: d.isActive !== false,
                              })),
                            })
                          }
                        >
                          <Pencil className="w-3 h-3" /> Edit / Durations
                        </Button>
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

          {/* Application Details Modal */}
          {selectedApp && (
            <div
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setSelectedApp(null)}
            >
              <div
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                      Application Details
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white font-mono">
                      {selectedApp.applicationReference}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedApp(null)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-5 text-xs">
                  {/* Applicant Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Full Name</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {selectedApp.fullName || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Mobile Number</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-blue-600" />
                        <span>{selectedApp.mobile || "—"}</span>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Email Address</div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.email || "—"}
                      </div>
                    </div>
                  </div>

                  {/* Course & Program Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                    <div className="sm:col-span-2">
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Course / Program Name</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {selectedApp.courseName || selectedApp.serviceId?.title || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Category</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.categoryId?.name || selectedApp.priceSnapshot?.categoryName || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Duration</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.durationLabel || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Format</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 capitalize">
                        {selectedApp.certificateFormat === "digital_and_hardcopy"
                          ? "Digital PDF + Hard Copy"
                          : "Digital PDF"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Submitted On</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.createdAt ? new Date(selectedApp.createdAt).toLocaleString() : "—"}
                      </div>
                    </div>
                    {(selectedApp.relevantStartDate || selectedApp.relevantEndDate) && (
                      <div className="sm:col-span-2">
                        <div className="text-slate-500 font-semibold uppercase text-[10px]">Program Dates</div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                          {selectedApp.relevantStartDate
                            ? new Date(selectedApp.relevantStartDate).toLocaleDateString()
                            : "—"}{" "}
                          to{" "}
                          {selectedApp.relevantEndDate
                            ? new Date(selectedApp.relevantEndDate).toLocaleDateString()
                            : "—"}
                        </div>
                      </div>
                    )}
                    {selectedApp.achievementDetails && (
                      <div className="sm:col-span-2">
                        <div className="text-slate-500 font-semibold uppercase text-[10px]">Achievement / Project Summary</div>
                        <div className="text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-line">
                          {selectedApp.achievementDetails}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Payment & Status Info */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Total Fee</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                        ₹{Math.round((selectedApp.priceSnapshot?.totalPaise || 0) / 100)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Payment</div>
                      <div className="font-bold uppercase text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.paymentStatus}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Status</div>
                      <div className="font-bold uppercase text-slate-800 dark:text-slate-200 mt-0.5">
                        {selectedApp.status}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Certificate ID</div>
                      <div className="font-mono font-bold text-blue-600 mt-0.5">
                        {selectedApp.certificateId?.certificateNumber || "—"}
                      </div>
                    </div>
                  </div>

                  {/* Custom Fields */}
                  {selectedApp.customFields && Object.keys(selectedApp.customFields).length > 0 && (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Additional Details</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {Object.entries(selectedApp.customFields).map(([key, val]) => (
                          <div key={key}>
                            <div className="text-[10px] text-slate-500 uppercase">{key}</div>
                            <div className="font-semibold text-slate-800 dark:text-slate-200 break-all">
                              {String(val ?? "—")}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Supporting Documents */}
                  {selectedApp.supportingDocuments?.length > 0 && (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Supporting Documents</div>
                      <div className="space-y-1.5">
                        {selectedApp.supportingDocuments.map((doc: any) => (
                          <div
                            key={doc.fileId || doc.fileName}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-950"
                          >
                            <span className="font-medium truncate">
                              {doc.key}: {doc.originalName || doc.fileName}
                            </span>
                            {doc.fileId && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1 shrink-0"
                                onClick={() =>
                                  certificateApi.downloadAuthenticatedFile(
                                    `/admin/certificates/applications/${encodeURIComponent(selectedApp._id)}/documents/${encodeURIComponent(doc.fileId)}`,
                                    doc.originalName || doc.fileName || "document"
                                  )
                                }
                              >
                                <Download className="w-3 h-3" /> Download
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedApp.lastGenerationError && (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300">
                      <div className="font-bold uppercase text-[10px]">Last Generation Error</div>
                      <div className="mt-0.5">{selectedApp.lastGenerationError}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {selectedApp.certificateId && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() =>
                            certificateApi.downloadAuthenticatedFile(
                              `/admin/certificates/issued/${encodeURIComponent(selectedApp.certificateId._id)}/download`,
                              `${selectedApp.certificateId.certificateNumber || "certificate"}.pdf`
                            )
                          }
                        >
                          <Download className="w-3.5 h-3.5" /> Download PDF
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            handleIssueOrRegenerate(selectedApp._id, true);
                            setSelectedApp(null);
                          }}
                        >
                          Regenerate PDF
                        </Button>
                      </>
                    )}
                    <Button size="sm" onClick={() => setSelectedApp(null)}>
                      Close
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Edit Service & Multi-Duration Pricing Modal */}
          {editingService && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
              <form
                onSubmit={handleSaveEditedService}
                className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div>
                    <h3 className="text-sm font-extrabold">Edit Service &amp; Duration Pricing</h3>
                    <p className="text-[11px] text-slate-500">
                      Add, edit, or toggle durations (e.g., 4 Weeks, 6 Weeks, 8 Weeks) with separate prices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingService(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400">Service Title</label>
                      <input
                        required
                        value={editingService.title || ""}
                        onChange={(e) => setEditingService({ ...editingService, title: e.target.value })}
                        className="w-full mt-1 rounded-lg border px-3 py-2 bg-transparent"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400">Code</label>
                      <input
                        required
                        value={editingService.code || ""}
                        onChange={(e) => setEditingService({ ...editingService, code: e.target.value })}
                        className="w-full mt-1 rounded-lg border px-3 py-2 bg-transparent uppercase font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400">Course / Program Name</label>
                    <input
                      required
                      value={editingService.courseName || ""}
                      onChange={(e) => setEditingService({ ...editingService, courseName: e.target.value })}
                      className="w-full mt-1 rounded-lg border px-3 py-2 bg-transparent"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400">Description</label>
                    <input
                      required
                      value={editingService.description || ""}
                      onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                      className="w-full mt-1 rounded-lg border px-3 py-2 bg-transparent"
                    />
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                          Durations &amp; Prices ({(editingService.durations || []).length})
                        </div>
                        <p className="text-[10px] text-slate-400">
                          <strong>Days</strong> = total days (4 Weeks = 28, 6 Weeks = 42, 8 Weeks = 56).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingService({
                            ...editingService,
                            durations: [
                              ...(editingService.durations || []),
                              { label: "8 Weeks", days: 56, priceInr: 699, isActive: true },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-[11px] font-bold hover:bg-blue-100"
                      >
                        <Plus className="w-3 h-3" /> Add Duration
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "4 Weeks", days: 28, priceInr: 299 },
                        { label: "6 Weeks", days: 42, priceInr: 499 },
                        { label: "8 Weeks", days: 56, priceInr: 699 },
                        { label: "12 Weeks", days: 84, priceInr: 999 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            if (
                              (editingService.durations || []).some(
                                (d: any) => d.label.toLowerCase() === preset.label.toLowerCase()
                              )
                            ) {
                              return;
                            }
                            setEditingService({
                              ...editingService,
                              durations: [...(editingService.durations || []), { ...preset, isActive: true }],
                            });
                          }}
                          className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          + {preset.label} ({preset.days}d)
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-400 px-1">
                      <span className="col-span-4">Label</span>
                      <span className="col-span-2">Days</span>
                      <span className="col-span-3">Price (₹)</span>
                      <span className="col-span-2">Status</span>
                      <span className="col-span-1"></span>
                    </div>

                    {(editingService.durations || []).map((dur: any, idx: number) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          required
                          value={dur.label}
                          onChange={(e) => {
                            const next = [...editingService.durations];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setEditingService({ ...editingService, durations: next });
                          }}
                          className="col-span-4 rounded-lg border px-2.5 py-2 bg-transparent"
                        />
                        <input
                          required
                          type="number"
                          min={1}
                          value={dur.days}
                          onChange={(e) => {
                            const next = [...editingService.durations];
                            next[idx] = { ...next[idx], days: Number(e.target.value) };
                            setEditingService({ ...editingService, durations: next });
                          }}
                          className="col-span-2 rounded-lg border px-2 py-2 bg-transparent font-mono"
                        />
                        <input
                          required
                          type="number"
                          min={0}
                          value={dur.priceInr}
                          onChange={(e) => {
                            const next = [...editingService.durations];
                            next[idx] = { ...next[idx], priceInr: Number(e.target.value) };
                            setEditingService({ ...editingService, durations: next });
                          }}
                          className="col-span-3 rounded-lg border px-2.5 py-2 bg-transparent font-mono font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...editingService.durations];
                            next[idx] = { ...next[idx], isActive: next[idx].isActive === false };
                            setEditingService({ ...editingService, durations: next });
                          }}
                          className={`col-span-2 py-1.5 rounded-lg text-[10px] font-bold border ${
                            dur.isActive !== false
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-500 border-slate-200"
                          }`}
                        >
                          {dur.isActive !== false ? "Active" : "Hidden"}
                        </button>
                        <button
                          type="button"
                          disabled={(editingService.durations || []).length <= 1}
                          onClick={() =>
                            setEditingService({
                              ...editingService,
                              durations: editingService.durations.filter((_: any, i: number) => i !== idx),
                            })
                          }
                          className="col-span-1 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingService(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={savingServiceEdit} className="gap-1.5">
                    {savingServiceEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
