"use client";

import React, { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  internshipOfferApi,
  type InternshipDurationOption,
  type InternshipOfferPublicConfig,
  type InternshipOfferRecord,
  type InternshipTimeSlot,
} from "@/lib/api/internship-offer-api";
import { certificateApi } from "@/lib/api/certificate-api";
import { Button } from "@/components/ui/button";

export function ShareableLinksPanel() {
  const [origin, setOrigin] = useState("https://nuvexora.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const links = [
    { label: "Internship Offer Form", path: "/internship-apply" },
    { label: "Verify Certificate", path: "/verify" },
    { label: "Career Assistance", path: "/career-assistance" },
  ];

  const copyLink = async (fullUrl: string, label: string) => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success(`Copied ${label} link!`);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          <Link2 className="w-4 h-4 text-blue-600" />
          <span>Shareable Direct Links (Hidden from Public Menu)</span>
        </div>
        <span className="text-[11px] text-slate-500">
          Only accessible when shared directly
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {links.map((l) => {
          const fullUrl = `${origin}${l.path}`;
          return (
            <div
              key={l.path}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {l.label}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{l.path}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => copyLink(fullUrl, l.label)}
                  title={`Copy ${fullUrl}`}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <a
                  href={l.path}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open ${l.path}`}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-blue-600"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminOfferLettersPanel({
  onIssueCertificateFromOffer,
}: {
  onIssueCertificateFromOffer: (offer: InternshipOfferRecord) => void;
}) {
  const [offers, setOffers] = useState<InternshipOfferRecord[]>([]);
  const [config, setConfig] = useState<InternshipOfferPublicConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [search, setSearch] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingOffer, setCreatingOffer] = useState(false);
  const [offerForm, setOfferForm] = useState({
    studentName: "",
    email: "",
    phone: "",
    collegeName: "",
    fieldOfStudy: "",
    semester: "6th Semester",
    courseName: "",
    durationDays: 28,
    mode: "online" as "online" | "offline",
    showModeOnLetter: true,
    timeSlot: "",
    startDate: new Date().toISOString().slice(0, 10),
    amountInr: 1999,
    paymentStatus: "pending" as "pending" | "paid" | "free",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const [list, cfg] = await Promise.all([
        internshipOfferApi.listAdminOffers({ search }),
        internshipOfferApi.getAdminConfig(),
      ]);
      setOffers(list);
      setConfig(cfg);
      if (cfg) {
        setOfferForm((prev) => ({
          ...prev,
          courseName: prev.courseName || cfg.courses?.[0] || "",
          durationDays: prev.durationDays || cfg.durations?.[0]?.days || 28,
          amountInr:
            cfg.durations?.find((d) => d.days === prev.durationDays)?.priceInr ??
            cfg.durations?.[0]?.priceInr ??
            prev.amountInr,
          timeSlot:
            prev.timeSlot ||
            (cfg.timeSlots?.[0]
              ? `${cfg.timeSlots[0].label} (${cfg.timeSlots[0].startTime} - ${cfg.timeSlots[0].endTime})`
              : ""),
        }));
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load internship offers.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingOffer(true);
    try {
      const matchedDur = config?.durations.find((d) => d.days === offerForm.durationDays);
      await internshipOfferApi.createAdminOffer({
        ...offerForm,
        durationLabel: matchedDur?.label || `${offerForm.durationDays} Days Internship`,
      });
      toast.success("Offer Letter created!");
      setShowCreateForm(false);
      setOfferForm((prev) => ({
        ...prev,
        studentName: "",
        email: "",
        phone: "",
        collegeName: "",
        fieldOfStudy: "",
        notes: "",
      }));
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create offer letter.");
    } finally {
      setCreatingOffer(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSavingCfg(true);
    try {
      const updated = await internshipOfferApi.updateAdminConfig(config);
      setConfig(updated);
      toast.success("Offer letter configuration saved!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save config.");
    } finally {
      setSavingCfg(false);
    }
  };

  const handleStatusUpdate = async (
    offerId: string,
    patch: Partial<InternshipOfferRecord>
  ) => {
    try {
      await internshipOfferApi.updateAdminOffer(offerId, patch);
      toast.success("Offer letter updated.");
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update.");
    }
  };

  const handleDelete = async (offerId: string) => {
    if (!window.confirm("Delete this internship offer application?")) return;
    try {
      await internshipOfferApi.deleteAdminOffer(offerId);
      toast.success("Deleted.");
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete.");
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Offer Applications Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Internship Offer Letters &amp; Joined Students ({offers.length})
            </h2>
            <p className="text-xs text-slate-500">
              Manage student details, joining/end dates, time slots, and issue completion certificates once done.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder="Search name, phone, email, college..."
              className="w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <Button size="sm" variant="outline" onClick={load}>
              Search
            </Button>
            <Button
              size="sm"
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreateForm ? "Close Form" : "Create Offer Letter"}
            </Button>
          </div>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleAdminCreateOffer}
            className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-4 text-xs"
          >
            <div className="font-extrabold text-slate-900 dark:text-white">
              Add New Internship Offer Letter (Admin Direct)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Student Full Name *"
                value={offerForm.studentName}
                onChange={(e) => setOfferForm({ ...offerForm, studentName: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="email"
                required
                placeholder="Email Address *"
                value={offerForm.email}
                onChange={(e) => setOfferForm({ ...offerForm, email: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="tel"
                required
                placeholder="Phone Number *"
                value={offerForm.phone}
                onChange={(e) => setOfferForm({ ...offerForm, phone: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="College / University Name *"
                value={offerForm.collegeName}
                onChange={(e) => setOfferForm({ ...offerForm, collegeName: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Field of Study (e.g. B.Tech CSE, BCA) *"
                value={offerForm.fieldOfStudy}
                onChange={(e) => setOfferForm({ ...offerForm, fieldOfStudy: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Semester (e.g. 6th Semester) *"
                value={offerForm.semester}
                onChange={(e) => setOfferForm({ ...offerForm, semester: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <select
                value={offerForm.courseName}
                onChange={(e) => setOfferForm({ ...offerForm, courseName: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                {(config?.courses || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={offerForm.durationDays}
                onChange={(e) => {
                  const days = Number(e.target.value);
                  const dur = config?.durations.find((d) => d.days === days);
                  setOfferForm({
                    ...offerForm,
                    durationDays: days,
                    amountInr: dur ? dur.priceInr : offerForm.amountInr,
                  });
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                {(config?.durations || []).map((d) => (
                  <option key={d.days} value={d.days}>{d.label} ({d.days} Days)</option>
                ))}
              </select>
              <select
                value={offerForm.mode}
                onChange={(e) => setOfferForm({ ...offerForm, mode: e.target.value as "online" | "offline" })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
              <select
                value={offerForm.timeSlot}
                onChange={(e) => setOfferForm({ ...offerForm, timeSlot: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                {(config?.timeSlots || []).map((s) => {
                  const val = `${s.label} (${s.startTime} - ${s.endTime})`;
                  return <option key={val} value={val}>{val}</option>;
                })}
              </select>
              <input
                type="date"
                value={offerForm.startDate}
                onChange={(e) => setOfferForm({ ...offerForm, startDate: e.target.value })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                title="Joining Start Date"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={offerForm.amountInr}
                  onChange={(e) => setOfferForm({ ...offerForm, amountInr: Number(e.target.value) || 0 })}
                  placeholder="Fee ₹"
                  className="w-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                />
                <select
                  value={offerForm.paymentStatus}
                  onChange={(e) => setOfferForm({ ...offerForm, paymentStatus: e.target.value as any })}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="free">Free</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offerForm.showModeOnLetter}
                  onChange={(e) => setOfferForm({ ...offerForm, showModeOnLetter: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Show Online / Offline Mode on Offer Letter PDF
              </label>
              <Button type="submit" disabled={creatingOffer} size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                {creatingOffer ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
                Generate Offer Letter
              </Button>
            </div>
          </form>
        )}

        {offers.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No internship offer applications yet. Share{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
              /internship-apply
            </code>{" "}
            with students to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="py-2.5 pr-3">Course &amp; Mode</th>
                  <th className="py-2.5 pr-3">Duration &amp; Slot</th>
                  <th className="py-2.5 pr-3">Start → End Date</th>
                  <th className="py-2.5 pr-3">Fee / Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {offers.map((o) => (
                  <tr key={o._id}>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-slate-900 dark:text-white">{o.studentName}</div>
                      <div className="text-slate-500">{o.email}</div>
                      <div className="text-slate-500 font-medium">{o.phone}</div>
                      {(o.collegeName || o.fieldOfStudy || o.semester) && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {o.collegeName}
                          {o.fieldOfStudy ? ` • ${o.fieldOfStudy}` : ""}
                          {o.semester ? ` (${o.semester})` : ""}
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-blue-600 mt-0.5">{o.offerNumber}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{o.courseName}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                          {o.mode}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusUpdate(o._id, {
                              showModeOnLetter: o.showModeOnLetter === false ? true : false,
                            })
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                            o.showModeOnLetter !== false
                              ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                              : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800"
                          }`}
                          title="Toggle whether Online/Offline mode is printed on Offer Letter PDF"
                        >
                          {o.showModeOnLetter !== false ? "Mode: Shown" : "Mode: Hidden"}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{o.durationLabel}</div>
                      <div className="text-slate-500">{o.timeSlot}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div>
                        {new Date(o.startDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-blue-600 font-semibold">
                        →{" "}
                        {new Date(o.endDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </td>
                    <td className="py-3 pr-3 space-y-1">
                      <div className="font-bold">
                        {o.amountInr > 0 ? `₹${o.amountInr.toLocaleString("en-IN")}` : "Free"}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            o.paymentStatus === "paid" || o.paymentStatus === "free"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-blue-700">
                          {o.status}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={o.amountInr > 0 && o.paymentStatus !== "paid"}
                          title={
                            o.amountInr > 0 && o.paymentStatus !== "paid"
                              ? "Mark payment as Paid first before downloading Offer PDF"
                              : "Download Offer Letter PDF"
                          }
                          onClick={() => internshipOfferApi.downloadAdminOfferPdf(o._id, o.offerNumber)}
                          className="h-7 px-2 text-[11px] gap-1"
                        >
                          <Download className="w-3 h-3" />
                          Offer PDF
                        </Button>
                        {o.paymentStatus === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleStatusUpdate(o._id, { paymentStatus: "paid" })}
                            className="h-7 px-2 text-[11px] text-emerald-600"
                          >
                            Mark Paid
                          </Button>
                        )}
                        <Button
                          size="sm"
                          disabled={o.amountInr > 0 && o.paymentStatus !== "paid"}
                          title={
                            o.amountInr > 0 && o.paymentStatus !== "paid"
                              ? "Payment must be completed before issuing a certificate"
                              : "Issue Completion Certificate"
                          }
                          onClick={() => onIssueCertificateFromOffer(o)}
                          className="h-7 px-2 text-[11px] bg-blue-600 hover:bg-blue-700 text-white gap-1 disabled:opacity-40"
                        >
                          <Award className="w-3 h-3" />
                          Issue Cert
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDelete(o._id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Configuration: Courses, Durations & Pricing, Time Slots */}
      {config && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Internship Form Configuration (Admin Controlled)
              </h3>
              <p className="text-xs text-slate-500">
                Set available courses, durations (e.g. 14 days / 28 days) with prices, time slots, and signatory.
              </p>
            </div>
            <Button
              onClick={handleSaveConfig}
              disabled={savingCfg}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
              size="sm"
            >
              {savingCfg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Configuration
            </Button>
          </div>

          {/* Courses */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase text-slate-500 block">Courses</label>
            <div className="flex flex-wrap gap-2">
              {config.courses.map((c, idx) => (
                <span
                  key={`${c}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  {c}
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        courses: config.courses.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500 hover:text-rose-700"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 max-w-md">
              <input
                type="text"
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                placeholder="Add new course..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (!newCourse.trim()) return;
                  setConfig({ ...config, courses: [...config.courses, newCourse.trim()] });
                  setNewCourse("");
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Button>
            </div>
          </div>

          {/* Durations & Prices */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500">
                Durations &amp; Prices (₹)
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setConfig({
                    ...config,
                    durations: [
                      ...config.durations,
                      { label: "30 Days Internship", days: 30, priceInr: 1499, isActive: true },
                    ],
                  })
                }
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Duration
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {config.durations.map((d: InternshipDurationOption, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
                >
                  <input
                    type="text"
                    value={d.label}
                    onChange={(e) => {
                      const next = [...config.durations];
                      next[idx] = { ...d, label: e.target.value };
                      setConfig({ ...config, durations: next });
                    }}
                    placeholder="Label"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={d.days}
                    onChange={(e) => {
                      const next = [...config.durations];
                      next[idx] = { ...d, days: Number(e.target.value) || 1 };
                      setConfig({ ...config, durations: next });
                    }}
                    className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                    title="Days"
                  />
                  <input
                    type="number"
                    min={0}
                    value={d.priceInr}
                    onChange={(e) => {
                      const next = [...config.durations];
                      next[idx] = { ...d, priceInr: Number(e.target.value) || 0 };
                      setConfig({ ...config, durations: next });
                    }}
                    className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                    title="Price INR"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        durations: config.durations.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Time Slots */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500">Time Slots</label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setConfig({
                    ...config,
                    timeSlots: [
                      ...config.timeSlots,
                      { label: "Custom Batch", startTime: "11:00 AM", endTime: "02:00 PM", isActive: true },
                    ],
                  })
                }
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Slot
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {config.timeSlots.map((s: InternshipTimeSlot, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
                >
                  <input
                    type="text"
                    value={s.label}
                    onChange={(e) => {
                      const next = [...config.timeSlots];
                      next[idx] = { ...s, label: e.target.value };
                      setConfig({ ...config, timeSlots: next });
                    }}
                    placeholder="Slot label"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={s.startTime}
                    onChange={(e) => {
                      const next = [...config.timeSlots];
                      next[idx] = { ...s, startTime: e.target.value };
                      setConfig({ ...config, timeSlots: next });
                    }}
                    placeholder="10:00 AM"
                    className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={s.endTime}
                    onChange={(e) => {
                      const next = [...config.timeSlots];
                      next[idx] = { ...s, endTime: e.target.value };
                      setConfig({ ...config, timeSlots: next });
                    }}
                    placeholder="01:00 PM"
                    className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        timeSlots: config.timeSlots.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-rose-500 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Office Address & Signatory */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-1">
                Offline Studio Address
              </label>
              <input
                type="text"
                value={config.officeAddress}
                onChange={(e) => setConfig({ ...config, officeAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-1">
                Signatory Name
              </label>
              <input
                type="text"
                value={config.signatoryName || ""}
                onChange={(e) => setConfig({ ...config, signatoryName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 block mb-1">
                Signatory Title
              </label>
              <input
                type="text"
                value={config.signatoryTitle || ""}
                onChange={(e) => setConfig({ ...config, signatoryTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={config.showModeOnLetter !== false}
              onChange={(e) => setConfig({ ...config, showModeOnLetter: e.target.checked })}
              className="rounded border-slate-300"
            />
            Show Online / Offline Mode on Offer Letter PDF by default
          </label>
        </div>
      )}
    </div>
  );
}

const PERFORMANCE_SUGGESTIONS = [
  "Successfully engineered and delivered assigned production modules with clean architecture and on-time execution.",
  "Demonstrated strong technical proficiency, problem-solving skills, and consistent collaboration throughout the internship.",
  "Completed all internship milestones, code reviews, and capstone deliverables with commendable quality and dedication.",
  "Exhibited rapid learning ability and built scalable full-stack features adhering to industry best practices.",
];

function computeAutoEndDate(startStr: string, durationLabel: string): string {
  if (!startStr) return "";
  const match = durationLabel.match(/(\d+)/);
  if (!match) return "";
  const days = parseInt(match[1], 10);
  if (!Number.isFinite(days) || days <= 0) return "";
  const d = new Date(startStr);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AdminDirectCertificatePanel({
  prefillOffer,
  onClearPrefill,
}: {
  prefillOffer: InternshipOfferRecord | null;
  onClearPrefill: () => void;
}) {
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [courseName, setCourseName] = useState("");
  const [durationLabel, setDurationLabel] = useState("28 Days Internship");
  const [relevantStartDate, setRelevantStartDate] = useState("");
  const [relevantEndDate, setRelevantEndDate] = useState("");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [achievementDetails, setAchievementDetails] = useState("");
  const [signatoryName, setSignatoryName] = useState("Director of Engineering");
  const [signatoryTitle, setSignatoryTitle] = useState("Nuvexora Technologies");

  const [issuing, setIssuing] = useState(false);
  const [issuedList, setIssuedList] = useState<any[]>([]);
  const [certSearch, setCertSearch] = useState("");
  const [lastIssued, setLastIssued] = useState<any | null>(null);

  const loadIssued = async (q?: string) => {
    try {
      const list = await internshipOfferApi.listIssuedCertificates(q ?? certSearch);
      setIssuedList(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadIssued("");
  }, []);

  // Automatically compute Internship End Date when Start Date or Duration Label changes
  useEffect(() => {
    if (relevantStartDate) {
      const autoEnd = computeAutoEndDate(relevantStartDate, durationLabel);
      if (autoEnd) {
        setRelevantEndDate(autoEnd);
      }
    }
  }, [relevantStartDate, durationLabel]);

  useEffect(() => {
    if (prefillOffer) {
      setRecipientName(prefillOffer.studentName);
      setRecipientEmail(prefillOffer.email);
      setPhone(prefillOffer.phone);
      setCourseName(prefillOffer.courseName);
      setDurationLabel(prefillOffer.durationLabel);
      setRelevantStartDate(prefillOffer.startDate ? prefillOffer.startDate.slice(0, 10) : "");
      setRelevantEndDate(prefillOffer.endDate ? prefillOffer.endDate.slice(0, 10) : "");
    }
  }, [prefillOffer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuing(true);
    try {
      const cert = await internshipOfferApi.directIssueCertificate({
        recipientName,
        recipientEmail,
        phone,
        courseName,
        durationLabel,
        relevantStartDate: relevantStartDate || undefined,
        relevantEndDate: relevantEndDate || undefined,
        issueDate: issueDate || undefined,
        achievementDetails,
        signatoryName,
        signatoryTitle,
        internshipOfferId: prefillOffer?._id,
      });
      setLastIssued(cert);
      toast.success(`Certificate ${cert.certificateNumber} issued!`);
      onClearPrefill();
      loadIssued();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to issue certificate.");
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-600" />
              Create &amp; Issue Certificate (Admin Direct)
            </h2>
            <p className="text-xs text-slate-500">
              Enter student &amp; internship details to generate a verified PDF certificate with QR code.
            </p>
          </div>
          {prefillOffer && (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold">
              Linked to Offer: {prefillOffer.offerNumber}
              <button type="button" onClick={onClearPrefill} className="hover:text-rose-500">
                ×
              </button>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Student / Recipient Name *
            </label>
            <input
              type="text"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Course / Internship Domain *
            </label>
            <input
              type="text"
              required
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Full Stack Web Development"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Duration Label *
            </label>
            <input
              type="text"
              required
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              placeholder="28 Days Internship"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Certificate Issue Date
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Internship Start Date
            </label>
            <input
              type="date"
              value={relevantStartDate}
              onChange={(e) => setRelevantStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Internship End Date
            </label>
            <input
              type="date"
              value={relevantEndDate}
              onChange={(e) => setRelevantEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div>
            <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
              Signatory Name
            </label>
            <input
              type="text"
              value={signatoryName}
              onChange={(e) => setSignatoryName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 space-y-2">
            <label className="font-bold text-slate-600 dark:text-slate-300 block">
              Project / Performance Remarks (Click a suggestion or type custom)
            </label>
            <input
              type="text"
              value={achievementDetails}
              onChange={(e) => setAchievementDetails(e.target.value)}
              placeholder="Select a quick suggestion below or type custom remarks..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
            <div className="flex flex-wrap gap-1.5">
              {PERFORMANCE_SUGGESTIONS.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAchievementDetails(s)}
                  className={`text-left text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                    achievementDetails === s
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:border-blue-400"
                  }`}
                >
                  + {s.length > 68 ? `${s.slice(0, 68)}...` : s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button
            type="submit"
            disabled={issuing}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-2"
          >
            {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
            Generate &amp; Issue Certificate
          </Button>

          {lastIssued && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="font-bold">{lastIssued.certificateNumber}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  certificateApi.downloadAuthenticatedFile(
                    `/admin/certificates/issued/${lastIssued._id}/download`,
                    `${lastIssued.certificateNumber}.pdf`
                  )
                }
                className="h-7 px-2 text-[11px] gap-1"
              >
                <Download className="w-3 h-3" />
                Download PDF
              </Button>
            </div>
          )}
        </div>
      </form>

      {/* Issued Certificates List with Name / Phone / Cert# Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Issued Certificates ({issuedList.length})
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={certSearch}
              onChange={(e) => setCertSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadIssued(certSearch)}
              placeholder="Search by name, phone, email, cert #..."
              className="w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <Button type="button" size="sm" variant="outline" onClick={() => loadIssued(certSearch)}>
              Search
            </Button>
          </div>
        </div>
        {issuedList.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No matching certificates found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="py-2 pr-3">Certificate #</th>
                  <th className="py-2 pr-3">Recipient</th>
                  <th className="py-2 pr-3">Course &amp; Duration</th>
                  <th className="py-2 pr-3">Issued Date</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {issuedList.map((c) => (
                  <tr key={c._id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-blue-600">{c.certificateNumber}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-slate-900 dark:text-white">{c.recipientName}</div>
                      <div className="text-slate-500">{c.recipientEmail}</div>
                      {c.applicationId?.mobile && c.applicationId.mobile !== "9999999999" && (
                        <div className="text-slate-500 font-medium">{c.applicationId.mobile}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{c.courseName}</div>
                      <div className="text-slate-500">{c.durationLabel}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {new Date(c.issueDate).toLocaleDateString("en-IN")}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            certificateApi.downloadAuthenticatedFile(
                              `/admin/certificates/issued/${c._id}/download`,
                              `${c.certificateNumber}.pdf`
                            )
                          }
                          className="h-7 px-2 text-[11px] gap-1"
                        >
                          <Download className="w-3 h-3" />
                          Download PDF
                        </Button>
                        <a
                          href={`/verify/${c.certificateNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-blue-500"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Verify
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
