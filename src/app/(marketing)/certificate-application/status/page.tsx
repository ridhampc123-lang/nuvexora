"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { certificateApi } from "@/lib/api/certificate-api";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";

export default function CertificateStatusLookupPage() {
  const [appRef, setAppRef] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  // Correction modal state
  const [correctionReason, setCorrectionReason] = useState("");
  const [requestedName, setRequestedName] = useState("");
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("nuvexora_last_cert_application");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.applicationReference) setAppRef(parsed.applicationReference);
          if (parsed.guestAccessToken) setToken(parsed.guestAccessToken);
        }
      } catch {}
    }
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await certificateApi.guestLookup(appRef.trim(), token.trim());
      setData(res);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid application reference or access token.");
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.certificate?._id) return;
    setSubmittingCorrection(true);
    try {
      await certificateApi.submitGuestCorrectionRequest({
        certificateId: data.certificate._id,
        guestAccessToken: token.trim(),
        requestedFields: {
          recipientName: requestedName.trim() || undefined,
        },
        reason: correctionReason.trim(),
      });
      toast.success("Correction request submitted for admin review.");
      setCorrectionReason("");
      setRequestedName("");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit correction request.");
    } finally {
      setSubmittingCorrection(false);
    }
  };

  return (
    <section className="py-16 bg-slate-50 min-h-[75vh]">
      <Container className="max-w-3xl space-y-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Track Application &amp; Download Certificate
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter your Application Reference and Guest Access Token to view payment history, status, and download your issued PDF.
          </p>

          <form onSubmit={handleLookup} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Application Reference
                </label>
                <input
                  type="text"
                  required
                  value={appRef}
                  onChange={(e) => setAppRef(e.target.value)}
                  placeholder="NUV-APP-20261229-XXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Guest Access Token
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your access token"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </div>
            <Button type="submit" disabled={loading} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Lookup Application
            </Button>
          </form>

          {error && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {data && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-mono text-slate-500">{data.application.applicationReference}</div>
                <h2 className="text-xl font-bold text-slate-900">{data.application.fullName}</h2>
                <p className="text-xs text-slate-600">
                  {data.application.courseName} ({data.application.durationLabel})
                </p>
              </div>
              <div className="flex gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 uppercase">
                  Status: {data.application.status}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 uppercase">
                  Payment: {data.application.paymentStatus}
                </span>
              </div>
            </div>

            {data.certificate && (
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  <div>
                    <div className="text-xs font-bold uppercase text-emerald-800">Issued Certificate</div>
                    <div className="font-mono font-bold text-slate-900">
                      {data.certificate.certificateNumber}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <a
                    href={certificateApi.getGuestDownloadUrl(data.application._id, token.trim())}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
                      <Download className="w-4 h-4" />
                      Download PDF
                    </Button>
                  </a>
                  <Link href={`/verify/${data.certificate.certificateNumber}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <ExternalLink className="w-4 h-4" />
                      Verify
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {data.certificate && (
              <form onSubmit={handleCorrectionSubmit} className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" />
                  Request Certificate Correction
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={requestedName}
                    onChange={(e) => setRequestedName(e.target.value)}
                    placeholder="Corrected Name (if needed)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="Reason for correction request..."
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline" disabled={submittingCorrection}>
                  {submittingCorrection ? "Submitting..." : "Submit Correction Request"}
                </Button>
              </form>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}
