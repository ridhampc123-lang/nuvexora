"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { SoftverraLogoMark } from "@/components/common/softverra-logo-mark";
import { DynamicApplicationForm } from "@/components/recruitment/dynamic-application-form";
import {
  getPublicApplicationByToken,
  getRecruitmentErrorMessage,
  submitPublicApplication,
} from "@/lib/api/recruitment-api";
import type { PublicJobApplicationPayload } from "@/types/recruitment";

interface SubmissionSuccessData {
  applicationReference: string;
  submittedAt: string;
  jobTitle: string;
  department?: string;
  candidateName: string;
}

interface FetchState {
  loadedToken: string | null;
  payload: PublicJobApplicationPayload | null;
  unavailableReason: {
    message: string;
    reason?: string;
    jobTitle?: string;
  } | null;
}

export default function PublicJobApplicationPage() {
  const params = useParams();
  const token = String(params.token || "");

  const [fetchState, setFetchState] = useState<FetchState>({
    loadedToken: null,
    payload: null,
    unavailableReason: null,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<SubmissionSuccessData | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;

    getPublicApplicationByToken(token)
      .then((res) => {
        if (!active) return;
        setFetchState({
          loadedToken: token,
          payload: res,
          unavailableReason: null,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const maybeResp = (
          err as {
            response?: {
              data?: { message?: string; data?: { reason?: string; jobTitle?: string } };
            };
          }
        )?.response?.data;
        setFetchState({
          loadedToken: token,
          payload: null,
          unavailableReason: {
            message:
              maybeResp?.message ||
              "This job application link is unavailable, paused, expired, or invalid.",
            reason: maybeResp?.data?.reason,
            jobTitle: maybeResp?.data?.jobTitle,
          },
        });
      });

    return () => {
      active = false;
    };
  }, [token]);

  const loading = Boolean(token) && fetchState.loadedToken !== token;
  const { payload, unavailableReason } = fetchState;

  const handleSubmit = async (
    answers: Record<string, string | string[]>,
    filesByFieldId: Record<string, File>
  ) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitPublicApplication(token, answers, filesByFieldId);
      setSuccessData(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setSubmitError(
        getRecruitmentErrorMessage(
          err,
          "Unable to submit your application. Please review your entries and try again."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Minimal Branded Header (No Admin Navigation, No Other Job Links) */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SoftverraLogoMark size={36} showGlow={false} />
            <div className="flex flex-col leading-none">
              <span className="font-sans text-base font-black tracking-tight text-slate-900 dark:text-white">
                Softverra <span className="text-blue-600">TECHNOLOGIES</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-0.5">
                Official Recruitment Portal
              </span>
            </div>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span>Encrypted Application</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {loading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-16 text-center shadow-sm">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              Loading job application form...
            </p>
          </div>
        ) : successData ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-12 shadow-sm text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2 max-w-lg mx-auto">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                Application Submitted Successfully
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Thank you, <strong>{successData.candidateName}</strong>. Your application for{" "}
                <strong>{successData.jobTitle}</strong> at Softverra Technologies has been received.
              </p>
            </div>

            <div className="max-w-md mx-auto p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Application Reference Number
                </div>
                <div className="text-xl font-mono font-extrabold text-blue-600 dark:text-blue-400 mt-1">
                  {successData.applicationReference}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>Submitted On</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {new Date(successData.submittedAt).toLocaleString()}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Please keep your reference number for future correspondence. Our recruitment team will review your profile and reach out if shortlisted.
            </p>
          </div>
        ) : unavailableReason || !payload?.available || !payload.job || !payload.form ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-10 sm:p-14 shadow-sm text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              {unavailableReason?.jobTitle && (
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {unavailableReason.jobTitle}
                </div>
              )}
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Application Form Unavailable
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {unavailableReason?.message ||
                  "This position is not currently accepting applications."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Selected Position Header Card */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-200/70 dark:border-blue-800">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{payload.job.department}</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {payload.job.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-600" />
                  {payload.job.location} ({payload.job.workArrangement})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-blue-600" />
                  {payload.job.employmentType}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Experience: {payload.job.experienceRequirement}
                </span>
                {payload.job.applicationDeadline && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-600" />
                    Apply by{" "}
                    {new Date(payload.job.applicationDeadline).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>

              {payload.job.showDescriptionOnPublicForm && (
                <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4 text-sm text-slate-700 dark:text-slate-300">
                  {payload.job.description && (
                    <div>
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                        About the Role
                      </h2>
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {payload.job.description}
                      </p>
                    </div>
                  )}

                  {payload.job.responsibilities && payload.job.responsibilities.length > 0 && (
                    <div>
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                        Key Responsibilities
                      </h2>
                      <ul className="list-disc pl-5 space-y-1">
                        {payload.job.responsibilities.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {payload.job.requiredSkills && payload.job.requiredSkills.length > 0 && (
                    <div>
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                        Required Skills
                      </h2>
                      <div className="flex flex-wrap gap-1.5">
                        {payload.job.requiredSkills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {payload.job.qualifications && payload.job.qualifications.length > 0 && (
                    <div>
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                        Qualifications
                      </h2>
                      <ul className="list-disc pl-5 space-y-1">
                        {payload.job.qualifications.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Dynamic Configured Form */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Candidate Application Form
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Fields marked with <span className="text-rose-500 font-bold">*</span> are required.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Private & Confidential
                </span>
              </div>

              <DynamicApplicationForm
                fields={payload.form.fields}
                jobTitle={payload.job.title}
                mode="live"
                isSubmitting={isSubmitting}
                serverError={submitError}
                onSubmit={handleSubmit}
              />
            </section>
          </div>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} Softverra Technologies. All rights reserved.</span>
          <span>Candidate information is handled confidentially for recruitment purposes only.</span>
        </div>
      </footer>
    </div>
  );
}
