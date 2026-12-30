"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { certificateApi } from "@/lib/api/certificate-api";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";

interface VerificationResult {
  verificationStatus: "valid" | "revoked" | "expired" | "not_found";
  certificateNumber: string;
  recipientName?: string;
  categoryName?: string;
  courseName?: string;
  durationLabel?: string;
  issueDate?: string;
  expiryDate?: string | null;
  issuingOrganization?: string;
  revokedAt?: string;
  revocationReason?: string;
}

export default function VerifyCertificatePage() {
  const params = useParams();
  const certNumber = String(params?.certificateNumber || "").trim();
  const [data, setData] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!certNumber) return;
    let active = true;
    setLoading(true);
    setError("");

    certificateApi
      .verifyPublicCertificate(certNumber)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          if (err?.response?.status === 404) {
            setData({
              verificationStatus: "not_found",
              certificateNumber: certNumber.toUpperCase(),
            });
          } else {
            setError(err?.response?.data?.message || "Unable to verify certificate at this moment.");
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [certNumber]);

  const statusConfig = {
    valid: {
      badge: "Verified & Authentic",
      title: "Certificate is Valid",
      desc: "This certificate was officially issued by Softverra Technologies and is currently active.",
      icon: CheckCircle2,
      bg: "bg-emerald-50 border-emerald-200 text-emerald-800",
      iconColor: "text-emerald-600",
    },
    revoked: {
      badge: "Revoked",
      title: "Certificate Has Been Revoked",
      desc: "This certificate is no longer valid and has been revoked by Softverra Technologies.",
      icon: XCircle,
      bg: "bg-rose-50 border-rose-200 text-rose-800",
      iconColor: "text-rose-600",
    },
    expired: {
      badge: "Expired",
      title: "Certificate Has Expired",
      desc: "The validity period for this certificate has elapsed.",
      icon: Clock,
      bg: "bg-amber-50 border-amber-200 text-amber-800",
      iconColor: "text-amber-600",
    },
    not_found: {
      badge: "Not Found",
      title: "Certificate Not Found",
      desc: "No certificate matching this ID exists in the official Softverra Technologies registry.",
      icon: ShieldAlert,
      bg: "bg-slate-100 border-slate-300 text-slate-800",
      iconColor: "text-slate-600",
    },
  };

  const currentStatus = data ? statusConfig[data.verificationStatus] : null;
  const StatusIcon = currentStatus?.icon || ShieldCheck;

  return (
    <section className="py-16 md:py-24 bg-slate-50 min-h-[75vh]">
      <Container className="max-w-3xl">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-4 py-1.5 text-xs font-semibold text-blue-700 mb-3">
            <ShieldCheck className="w-4 h-4" />
            <span>Softverra Official Credential Verification</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Certificate Verification Registry
          </h1>
          <p className="text-slate-600 text-sm mt-2">
            Real-time cryptographic &amp; database verification for Softverra Technologies credentials.
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">
              Verifying certificate <span className="font-mono font-bold">{certNumber}</span>...
            </p>
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm">
            <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
            <p className="text-sm text-rose-700 font-medium">{error}</p>
          </div>
        ) : data && currentStatus ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className={`p-6 border-b ${currentStatus.bg} flex items-start gap-4`}>
              <StatusIcon className={`w-8 h-8 shrink-0 mt-0.5 ${currentStatus.iconColor}`} />
              <div>
                <span className="text-xs font-bold uppercase tracking-wider">{currentStatus.badge}</span>
                <h2 className="text-xl font-bold mt-0.5">{currentStatus.title}</h2>
                <p className="text-sm opacity-90 mt-1">{currentStatus.desc}</p>
              </div>
            </div>

            {data.verificationStatus !== "not_found" && (
              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Certificate Number</div>
                    <div className="text-base font-mono font-bold text-slate-900 mt-1">
                      {data.certificateNumber}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Recipient Name</div>
                    <div className="text-base font-bold text-slate-900 mt-1">{data.recipientName}</div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Certificate Category</div>
                    <div className="text-sm font-semibold text-slate-800 mt-1 flex items-center gap-2">
                      <Award className="w-4 h-4 text-blue-600" />
                      {data.categoryName}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Program / Course</div>
                    <div className="text-sm font-semibold text-slate-800 mt-1">{data.courseName}</div>
                  </div>
                  {data.durationLabel && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-xs font-semibold text-slate-500 uppercase">Duration</div>
                      <div className="text-sm font-semibold text-slate-800 mt-1">{data.durationLabel}</div>
                    </div>
                  )}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500 uppercase">Issue Date</div>
                    <div className="text-sm font-semibold text-slate-800 mt-1 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-500" />
                      {data.issueDate ? new Date(data.issueDate).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      }) : "—"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    Issued by <strong className="text-slate-700">{data.issuingOrganization}</strong>
                  </span>
                  {data.verificationStatus === "revoked" && data.revocationReason && (
                    <span className="text-rose-600 font-medium">Reason: {data.revocationReason}</span>
                  )}
                </div>
              </div>
            )}

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <Link href="/verify" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
                <Search className="w-3.5 h-3.5" /> Verify another certificate
              </Link>
              <Link href="/certificate-application">
                <Button size="sm" variant="outline">
                  Apply for a Certificate
                </Button>
              </Link>
            </div>
          </div>
        ) : null}
      </Container>
    </section>
  );
}
