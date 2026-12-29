"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { certificateApi } from "@/lib/api/certificate-api";
import { Button } from "@/components/ui/button";

export function MyCertificatesDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({
    applications: [],
    payments: [],
    certificates: [],
    correctionRequests: [],
  });
  const [correctionCertId, setCorrectionCertId] = useState<string>("");
  const [requestedName, setRequestedName] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = () => {
    setLoading(true);
    certificateApi
      .getMyDashboard()
      .then((res) => setData(res || { applications: [], payments: [], certificates: [], correctionRequests: [] }))
      .catch(() => toast.error("Failed to load your certificates."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyVerifyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Verification URL copied!");
    } catch {
      toast.error("Failed to copy URL.");
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionCertId) return;
    setSubmitting(true);
    try {
      await certificateApi.submitMyCorrectionRequest({
        certificateId: correctionCertId,
        requestedFields: { recipientName: requestedName.trim() || undefined },
        reason: reason.trim(),
      });
      toast.success("Correction request submitted.");
      setCorrectionCertId("");
      setRequestedName("");
      setReason("");
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit correction request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-blue-600" />
            My Certificates &amp; Applications
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Download issued certificates, copy public verification links, and track payments.
          </p>
        </div>
        <Link href="/certificate-application">
          <Button className="gap-2 bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="w-4 h-4" />
            Apply for Certificate
          </Button>
        </Link>
      </div>

      {/* Issued Certificates */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          Issued Certificates ({data.certificates.length})
        </h2>
        {data.certificates.length === 0 ? (
          <p className="text-sm text-slate-500">No certificates issued yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.certificates.map((cert: any) => (
              <div
                key={cert._id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-600">{cert.certificateNumber}</span>
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {cert.status}
                  </span>
                </div>
                <div className="font-bold text-slate-900 dark:text-white">{cert.courseName}</div>
                <div className="text-xs text-slate-500">
                  {cert.categoryName} · {cert.durationLabel} · Issued{" "}
                  {new Date(cert.issueDate).toLocaleDateString()}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    size="sm"
                    className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() =>
                      certificateApi.downloadAuthenticatedFile(
                        `/certificates/my/${encodeURIComponent(cert._id)}/download`,
                        `${cert.certificateNumber || "certificate"}.pdf`
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => handleCopyVerifyUrl(cert.verificationUrl)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Verify URL
                  </Button>
                  <Link href={`/verify/${cert.certificateNumber}`}>
                    <Button size="sm" variant="ghost" className="gap-1">
                      <ExternalLink className="w-3.5 h-3.5" />
                      Verify
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setCorrectionCertId(cert._id)}
                  >
                    Request Correction
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Correction Request Form */}
      {correctionCertId && (
        <form
          onSubmit={handleCorrectionSubmit}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Submit Correction Request
            </h3>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCorrectionCertId("")}>
              Cancel
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={requestedName}
              onChange={(e) => setRequestedName(e.target.value)}
              placeholder="Corrected Legal Name (optional)"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-transparent"
            />
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the correction needed..."
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-transparent"
            />
          </div>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Request"}
          </Button>
        </form>
      )}

      {/* Applications & Payment History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-blue-600" />
          Applications &amp; Payment History ({data.applications.length})
        </h2>
        {data.applications.length === 0 ? (
          <p className="text-sm text-slate-500">You have not submitted any certificate applications yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Reference</th>
                  <th className="py-2.5 pr-4">Program</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4">Fee</th>
                  <th className="py-2.5 pr-4">Payment</th>
                  <th className="py-2.5 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.applications.map((app: any) => (
                  <tr key={app._id}>
                    <td className="py-3 pr-4 font-mono font-semibold">{app.applicationReference}</td>
                    <td className="py-3 pr-4">{app.courseName}</td>
                    <td className="py-3 pr-4">{app.durationLabel}</td>
                    <td className="py-3 pr-4 font-bold">
                      ₹{Math.round((app.priceSnapshot?.totalPaise || 0) / 100)}
                    </td>
                    <td className="py-3 pr-4 uppercase font-semibold">{app.paymentStatus}</td>
                    <td className="py-3 pr-4 uppercase font-semibold">{app.status}</td>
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
