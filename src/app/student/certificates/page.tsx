"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { certificateApi } from "@/lib/api/certificate-api";
import { Award, ExternalLink, Download, CreditCard, FileCheck, Loader2 } from "lucide-react";

export default function StudentCertificatesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["student-certificates"],
    queryFn: studentApi.getCertificates,
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  const { services = [], applications = [], payments = [], certificates = [] } = data || {};

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Certificates</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            View issued certificates, verification links, application history, and available certificate services.
          </p>
        </div>
        <Link
          href="/certificate-application"
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <span>Open Certificate Portal</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Issued Certificates */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Award className="w-4 h-4 text-purple-600" />
          Issued Certificates ({certificates.length})
        </h2>
        {certificates.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No certificates have been issued for your account yet. Certificates are issued only after verified eligibility and completion.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((c: any) => (
              <div
                key={c._id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-blue-600">
                    {c.certificateNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {c.status}
                  </span>
                </div>
                <div className="text-sm font-bold">{c.courseName}</div>
                <div className="text-xs text-slate-500">
                  Issued: {new Date(c.issuedAt).toLocaleDateString()} • {c.durationLabel}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      certificateApi.downloadAuthenticatedFile(
                        `/certificates/my/${encodeURIComponent(c._id)}/download`,
                        `${c.certificateNumber || "certificate"}.pdf`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Download PDF
                  </button>
                  {c.verificationUrl && (
                    <a
                      href={c.verificationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Verify
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Applications & Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-blue-600" />
            Application History
          </h2>
          {applications.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No certificate applications.</p>
          ) : (
            applications.map((app: any) => (
              <div
                key={app._id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">{app.courseName}</div>
                  <div className="text-slate-400 font-mono">{app.applicationReference}</div>
                </div>
                <span className="font-bold uppercase text-blue-600">{app.status}</span>
              </div>
            ))
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            Payment History
          </h2>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No payment records.</p>
          ) : (
            payments.map((p: any) => (
              <div
                key={p._id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">
                    ₹{(p.amountPaise / 100).toFixed(2)} ({p.currency})
                  </div>
                  <div className="text-slate-400 font-mono">{p.razorpayOrderId}</div>
                </div>
                <span className="font-bold uppercase text-emerald-600">{p.status}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Available Certificate Services */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-bold">Available Certificate Services</h2>
        {services.length === 0 ? (
          <p className="text-xs text-slate-400">No active certificate services configured.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {services.map((s: any) => (
              <div
                key={s._id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <div className="text-xs font-bold text-blue-600">{s.code}</div>
                <div className="text-sm font-bold">{s.title}</div>
                <p className="text-xs text-slate-500 line-clamp-2">{s.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
