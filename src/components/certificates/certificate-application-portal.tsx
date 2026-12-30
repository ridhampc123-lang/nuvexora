"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Upload,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  certificateApi,
  type CertificateCategoryDTO,
  type CertificateServiceDTO,
} from "@/lib/api/certificate-api";
import { useAuth } from "@/providers/auth-provider";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, callback: (resp: any) => void) => void;
    };
  }
}

export function CertificateApplicationPortal() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CertificateCategoryDTO[]>([]);
  const [services, setServices] = useState<CertificateServiceDTO[]>([]);
  const [activeTerms, setActiveTerms] = useState<any>(null);
  const [razorpayConfig, setRazorpayConfig] = useState<any>(null);

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedDurationLabel, setSelectedDurationLabel] = useState<string>("");
  const [certificateFormat, setCertificateFormat] = useState<"digital" | "digital_and_hardcopy">(
    "digital"
  );

  // Applicant fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [achievementDetails, setAchievementDetails] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [docFiles, setDocFiles] = useState<Record<string, File | null>>({});
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  // Short 3-step flow: form -> review -> issued
  const [step, setStep] = useState<"form" | "review" | "processing" | "issued">("form");
  const [submitting, setSubmitting] = useState(false);
  const [applicationResult, setApplicationResult] = useState<any>(null);
  const [guestToken, setGuestToken] = useState<string>("");
  const [issuedCertificate, setIssuedCertificate] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Track whether we've prefilled from authenticated user once
  const [prefilledFromUser, setPrefilledFromUser] = useState(false);

  if (user && !prefilledFromUser) {
    setPrefilledFromUser(true);
    if (!fullName && user.name) setFullName(user.name);
    if (!email && user.email) setEmail(user.email);
  }

  useEffect(() => {
    let active = true;
    certificateApi
      .getCatalog()
      .then((data) => {
        if (!active) return;
        const cats: CertificateCategoryDTO[] = data.categories || [];
        const svcs: CertificateServiceDTO[] = data.services || [];
        setCategories(cats);
        setServices(svcs);
        setActiveTerms(data.activeTerms || null);
        setRazorpayConfig(data.razorpay || null);
      })
      .catch(() => {
        toast.error("Failed to load certificate programs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const groupedServices = useMemo(() => {
    const groups: Array<{ categoryName: string; items: CertificateServiceDTO[] }> = [];
    const byCat = new Map<string, CertificateServiceDTO[]>();

    for (const svc of services) {
      const catId = typeof svc.categoryId === "string" ? svc.categoryId : svc.categoryId?._id || "other";
      const list = byCat.get(catId) || [];
      list.push(svc);
      byCat.set(catId, list);
    }

    for (const cat of categories) {
      const items = byCat.get(cat._id);
      if (items?.length) {
        groups.push({ categoryName: cat.name, items });
        byCat.delete(cat._id);
      }
    }

    for (const [, items] of byCat.entries()) {
      if (items.length) {
        groups.push({ categoryName: "Other Programs", items });
      }
    }

    return groups;
  }, [categories, services]);

  const selectedService = useMemo(
    () => services.find((s) => s._id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const activeDurations = useMemo(
    () => selectedService?.durations?.filter((d) => d.isActive) || [],
    [selectedService]
  );

  const selectedDuration = useMemo(
    () => activeDurations.find((d) => d.label === selectedDurationLabel) || null,
    [activeDurations, selectedDurationLabel]
  );

  const supportsHardCopy = Boolean(
    selectedService?.formatPricing?.hardCopyPaise &&
      selectedService.formatPricing.hardCopyPaise > 0
  );

  // Fee is computed only for display on the final review step (server re-verifies on order creation)
  const calculatedFeeInr = useMemo(() => {
    if (!selectedService || !selectedDuration) return 0;
    const base = (selectedService.basePricePaise || 0) / 100;
    const dur = selectedDuration.priceInr || (selectedDuration.pricePaise || 0) / 100;
    const fmt =
      certificateFormat === "digital_and_hardcopy"
        ? (selectedService.formatPricing?.hardCopyPaise || 0) / 100
        : (selectedService.formatPricing?.digitalPaise || 0) / 100;
    return Math.round(base + dur + fmt);
  }, [selectedService, selectedDuration, certificateFormat]);

  const handleServiceChange = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setSelectedDurationLabel("");
    setCertificateFormat("digital");
    setStartDate("");
    setEndDate("");
    setAchievementDetails("");
    setCustomFields({});
    setDocFiles({});
    setErrorMessage("");
  };

  const handleContinueToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!selectedService) {
      setErrorMessage("Please select the course certificate you want to apply for.");
      return;
    }
    if (!selectedDuration) {
      setErrorMessage("Please select a program duration.");
      return;
    }
    if (fullName.trim().length < 2) {
      setErrorMessage("Please enter your full legal name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(mobile.trim())) {
      setErrorMessage("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (selectedService.requiresDates && (!startDate || !endDate)) {
      setErrorMessage("Please provide both start and end dates.");
      return;
    }
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      setErrorMessage("End date cannot be earlier than start date.");
      return;
    }
    for (const f of selectedService.requiredFields || []) {
      if (f.required && !String(customFields[f.key] || "").trim()) {
        setErrorMessage(`${f.label} is required.`);
        return;
      }
    }
    for (const d of selectedService.requiredDocuments || []) {
      if (d.required && !docFiles[d.key]) {
        setErrorMessage(`Please upload ${d.label}.`);
        return;
      }
    }
    if (!termsAccepted) {
      setErrorMessage("Please accept the Terms & Conditions to continue.");
      return;
    }

    setStep("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitAndPay = async () => {
    if (!selectedService || !selectedDuration) return;
    setSubmitting(true);
    setErrorMessage("");

    try {
      const fd = new FormData();
      fd.append(
        "payload",
        JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          serviceId: selectedService._id,
          durationLabel: selectedDuration.label,
          certificateFormat,
          relevantStartDate: startDate || undefined,
          relevantEndDate: endDate || undefined,
          achievementDetails: achievementDetails.trim(),
          customFields,
          termsAccepted: true,
          termsVersionId: activeTerms?._id,
        })
      );

      for (const [key, file] of Object.entries(docFiles)) {
        if (file) fd.append(key, file);
      }

      const appRes = await certificateApi.submitApplication(fd);
      const createdApp = appRes.application;
      const token = appRes.guestAccessToken;
      setApplicationResult(createdApp);
      setGuestToken(token);

      if (typeof window !== "undefined") {
        localStorage.setItem(
          "nuvexora_last_cert_application",
          JSON.stringify({
            applicationReference: createdApp.applicationReference,
            guestAccessToken: token,
          })
        );
      }

      const orderRes = await certificateApi.createOrder(createdApp._id);

      if (!window.Razorpay) {
        throw new Error("Razorpay checkout script failed to load. Please refresh and try again.");
      }

      setStep("processing");

      const rzp = new window.Razorpay({
        key: orderRes.keyId || razorpayConfig?.keyId,
        amount: orderRes.amount,
        currency: orderRes.currency,
        name: "Softverra Technologies",
        description: `${selectedService.title} (${selectedDuration.label})`,
        order_id: orderRes.orderId,
        prefill: orderRes.prefill,
        theme: { color: "#1D4ED8" },
        modal: {
          ondismiss: async () => {
            await certificateApi
              .recordPaymentFailure({
                applicationId: createdApp._id,
                razorpayOrderId: orderRes.orderId,
                reason: "Checkout closed by applicant",
                status: "cancelled",
              })
              .catch(() => {});
            setSubmitting(false);
            setStep("review");
            toast.warning("Payment checkout was closed. You can retry anytime.");
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await certificateApi.verifyPayment({
              applicationId: createdApp._id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setApplicationResult(verifyRes.application);
            setIssuedCertificate(verifyRes.certificate || null);
            setStep("issued");
            toast.success(
              verifyRes.certificate
                ? "Payment verified and certificate generated!"
                : "Payment verified! Your application is queued for verification."
            );
          } catch (err: any) {
            setErrorMessage(
              err?.response?.data?.message ||
                "Payment verification failed. If amount was deducted, contact support with your reference."
            );
            setStep("review");
          } finally {
            setSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", async (resp: any) => {
        await certificateApi
          .recordPaymentFailure({
            applicationId: createdApp._id,
            razorpayOrderId: orderRes.orderId,
            razorpayPaymentId: resp?.error?.metadata?.payment_id,
            reason: resp?.error?.description || "Payment failed",
            status: "failed",
          })
          .catch(() => {});
        setErrorMessage(resp?.error?.description || "Payment failed. Please try again.");
        setSubmitting(false);
        setStep("review");
      });

      rzp.open();
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.message || err?.message || "Failed to process application."
      );
      setSubmitting(false);
      setStep("review");
    }
  };

  const currentStepIndex = step === "form" ? 0 : step === "review" || step === "processing" ? 1 : 2;

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      <section className="min-h-[calc(100vh-5rem)] bg-slate-50/70 dark:bg-slate-950 py-10 sm:py-14">
        <Container className="max-w-3xl space-y-6">
          {/* Compact Professional Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <BadgeCheck className="w-4 h-4" />
                <span>Softverra Official Credentials</span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                Apply for a Certificate
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Select your course certificate and duration, enter your details, and review the fee before paying.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link href="/certificate-application/status">
                <Button variant="outline" size="sm" className="rounded-lg text-xs font-semibold">
                  Track Status
                </Button>
              </Link>
              <Link href="/verify">
                <Button variant="ghost" size="sm" className="rounded-lg text-xs font-semibold">
                  Verify ID
                </Button>
              </Link>
            </div>
          </div>

          {/* Minimal 3-Step Indicator */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: "Details" },
              { label: "Review & Pay" },
              { label: "Certificate" },
            ].map((item, idx) => {
              const isActive = idx === currentStepIndex;
              const isCompleted = idx < currentStepIndex;
              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-white dark:bg-slate-900 border-blue-600 text-blue-700 dark:text-blue-400 shadow-xs"
                      : isCompleted
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400"
                        : "bg-white/60 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-500"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : isCompleted
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {isCompleted ? "✓" : idx + 1}
                  </span>
                  <span className="truncate">{item.label}</span>
                </div>
              );
            })}
          </div>

          {/* Main Card */}
          {loading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-14 text-center shadow-xs">
              <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-3" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Loading certificate programs...
              </p>
            </div>
          ) : step === "form" ? (
            <form
              onSubmit={handleContinueToReview}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6"
            >
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Course Certificate Selection (No price shown) */}
              <div className="space-y-2">
                <label
                  htmlFor="certificate-course"
                  className="block text-sm font-semibold text-slate-900 dark:text-white"
                >
                  Which course certificate do you want? <span className="text-rose-500">*</span>
                </label>
                <select
                  id="certificate-course"
                  required
                  value={selectedServiceId}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition"
                >
                  <option value="">Select a course certificate...</option>
                  {groupedServices.map((group) => (
                    <optgroup key={group.categoryName} label={group.categoryName}>
                      {group.items.map((svc) => (
                        <option key={svc._id} value={svc._id}>
                          {svc.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                {selectedService && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                      <Zap className="w-3.5 h-3.5 text-emerald-600" />
                      Instant automatic PDF &amp; QR generation
                    </span>
                    {selectedService.courseName && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span>{selectedService.courseName}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Duration Selection (No price shown) */}
              {selectedService && (
                <div className="space-y-2.5">
                  <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Select duration <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {activeDurations.map((d) => {
                      const active = selectedDurationLabel === d.label;
                      return (
                        <button
                          key={d.label}
                          type="button"
                          onClick={() => setSelectedDurationLabel(d.label)}
                          className={`rounded-xl border px-3.5 py-2.5 text-sm font-semibold text-center transition cursor-pointer ${
                            active
                              ? "border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600/20"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-blue-400"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Format Choice (only if service supports hard copy, no price shown) */}
              {selectedService && supportsHardCopy && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Certificate format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { id: "digital" as const, label: "Digital PDF Certificate" },
                      {
                        id: "digital_and_hardcopy" as const,
                        label: "Digital PDF + Printed Hard Copy",
                      },
                    ].map((opt) => {
                      const active = certificateFormat === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCertificateFormat(opt.id)}
                          className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium text-left transition cursor-pointer ${
                            active
                              ? "border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                              : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Applicant Details */}
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Applicant Details
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="full-name"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Full Legal Name (printed on certificate){" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="applicant-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="applicant-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="applicant-mobile"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="applicant-mobile"
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="10-digit Indian mobile"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Conditional Dates */}
              {selectedService?.requiresDates && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Program Start Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Program End Date <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Conditional Custom Fields */}
              {selectedService && selectedService.requiredFields?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedService.requiredFields.map((field) => (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {field.label} {field.required ? <span className="text-rose-500">*</span> : null}
                      </label>
                      {field.type === "select" && field.options?.length ? (
                        <select
                          required={field.required}
                          value={customFields[field.key] || ""}
                          onChange={(e) =>
                            setCustomFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        >
                          <option value="">Select...</option>
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === "textarea" ? (
                        <textarea
                          rows={2}
                          required={field.required}
                          placeholder={field.placeholder}
                          value={customFields[field.key] || ""}
                          onChange={(e) =>
                            setCustomFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        />
                      ) : (
                        <input
                          type={
                            field.type === "url"
                              ? "url"
                              : field.type === "number"
                                ? "number"
                                : field.type === "date"
                                  ? "date"
                                  : "text"
                          }
                          required={field.required}
                          placeholder={field.placeholder}
                          value={customFields[field.key] || ""}
                          onChange={(e) =>
                            setCustomFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Conditional Achievement Summary */}
              {selectedService?.requiresAchievementDetails && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Achievement / Project Summary (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={achievementDetails}
                    onChange={(e) => setAchievementDetails(e.target.value)}
                    placeholder="Briefly describe your completed project or score..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              {/* Conditional Supporting Documents */}
              {selectedService && selectedService.requiredDocuments?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Supporting Documents
                  </div>
                  {selectedService.requiredDocuments.map((doc) => (
                    <div
                      key={doc.key}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    >
                      <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {doc.label} {doc.required ? <span className="text-rose-500">*</span> : null}
                        <span className="font-normal text-slate-500 ml-1">
                          (Max {doc.maxSizeMb}MB)
                        </span>
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          accept={(doc.allowedExtensions || [".pdf", ".png", ".jpg"]).join(",")}
                          onChange={(e) =>
                            setDocFiles((prev) => ({
                              ...prev,
                              [doc.key]: e.target.files?.[0] || null,
                            }))
                          }
                          className="text-xs text-slate-600 dark:text-slate-400 max-w-[210px]"
                        />
                        <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Compact Terms & Conditions */}
              <div className="pt-2 space-y-2">
                <div className="flex items-start gap-2.5">
                  <input
                    id="accept-terms"
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <label
                    htmlFor="accept-terms"
                    className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
                  >
                    I confirm that my details are accurate and accept the{" "}
                    {activeTerms ? (
                      <button
                        type="button"
                        onClick={() => setShowTerms((v) => !v)}
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        Softverra Certificate Terms
                        <ChevronDown
                          className={`w-3 h-3 transition-transform ${showTerms ? "rotate-180" : ""}`}
                        />
                      </button>
                    ) : (
                      <span className="font-semibold">Softverra Certificate Terms &amp; Conditions</span>
                    )}
                    .
                  </label>
                </div>

                {showTerms && activeTerms && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line max-h-36 overflow-y-auto">
                    <strong className="text-slate-800 dark:text-slate-200">
                      {activeTerms.title} ({activeTerms.version})
                    </strong>
                    {"\n"}
                    {activeTerms.content}
                  </div>
                )}
              </div>

              {/* Continue Button (No price shown yet) */}
              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold h-12 rounded-xl gap-2 cursor-pointer"
                >
                  <span>Continue to Summary</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </form>
          ) : (step === "review" || step === "processing") && selectedService && selectedDuration ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Review &amp; Complete Payment
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Verify your certificate details before proceeding to secure checkout.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep("form")}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>

              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm">
                <div className="sm:col-span-2">
                  <div className="text-xs text-slate-500">Course Certificate</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedService.title}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Duration</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedDuration.label}
                  </div>
                </div>
                {supportsHardCopy && (
                  <div>
                    <div className="text-xs text-slate-500">Format</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {certificateFormat === "digital_and_hardcopy"
                        ? "Digital PDF + Hard Copy"
                        : "Digital PDF"}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-xs text-slate-500">Applicant Name</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {fullName}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Contact</div>
                  <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                    {email} · {mobile}
                  </div>
                </div>
                {startDate && endDate && (
                  <div className="sm:col-span-2">
                    <div className="text-xs text-slate-500">Program Dates</div>
                    <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                      {startDate} to {endDate}
                    </div>
                  </div>
                )}
              </div>

              {/* Price Revealed ONLY on Final Step */}
              <div className="flex items-center justify-between p-5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                    Certificate Fee
                  </div>
                  <div className="text-xs text-blue-600/90 dark:text-blue-400 mt-0.5">
                    Secured by Razorpay · UPI, Cards &amp; NetBanking
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-slate-950 dark:text-white">
                  ₹{calculatedFeeInr}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setStep("form")}
                  className="w-full sm:w-auto rounded-xl"
                >
                  Back to Details
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={submitting}
                  onClick={handleSubmitAndPay}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white gap-2 font-semibold rounded-xl h-12 px-8 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      Pay ₹{calculatedFeeInr} &amp; Submit
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : step === "issued" && applicationResult ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-900 shadow-sm overflow-hidden">
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 p-6 flex items-start gap-3.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Payment Verified
                  </span>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {issuedCertificate
                      ? "Your Certificate is Ready!"
                      : "Application Submitted for Verification"}
                  </h2>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                    Reference:{" "}
                    <span className="font-mono font-bold">
                      {applicationResult.applicationReference}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {issuedCertificate ? (
                  <div className="flex flex-col sm:flex-row gap-6 items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                    <div className="flex-1 space-y-2 text-center sm:text-left">
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {issuedCertificate.recipientName}
                      </div>
                      <div className="text-sm text-slate-700 dark:text-slate-300">
                        {issuedCertificate.courseName} ({issuedCertificate.durationLabel})
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Certificate ID:{" "}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {issuedCertificate.certificateNumber}
                        </span>
                      </div>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-2.5 pt-2">
                        <a
                          href={certificateApi.getGuestDownloadUrl(
                            applicationResult._id,
                            guestToken
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button className="gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl">
                            <Download className="w-4 h-4" />
                            Download PDF
                          </Button>
                        </a>
                        <Link href={`/verify/${issuedCertificate.certificateNumber}`}>
                          <Button variant="outline" className="gap-2 rounded-xl">
                            <ExternalLink className="w-4 h-4" />
                            Verify Online
                          </Button>
                        </Link>
                      </div>
                    </div>
                    {issuedCertificate.qrCodeDataUrl ? (
                      <div className="text-center bg-white p-3 rounded-xl border border-slate-200 shrink-0">
                        <img
                          src={issuedCertificate.qrCodeDataUrl}
                          alt="Verification QR Code"
                          className="w-28 h-28 mx-auto"
                        />
                        <div className="text-[10px] font-bold text-slate-500 mt-1.5">
                          Scan to Verify
                        </div>
                      </div>
                    ) : (
                      <QrCode className="w-16 h-16 text-slate-400 shrink-0" />
                    )}
                  </div>
                ) : (
                  <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl p-4 text-sm text-blue-900 dark:text-blue-200">
                    Your payment is verified and your certificate PDF is being generated
                    automatically. If it does not appear right away, check the Status &amp; Download
                    page using your reference and access token below.
                  </div>
                )}

                {guestToken && (
                  <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs space-y-1.5">
                    <div className="font-bold text-blue-300 uppercase tracking-wider">
                      Save Your Access Token
                    </div>
                    <p className="text-slate-300">
                      Use Reference{" "}
                      <span className="font-mono">{applicationResult.applicationReference}</span>{" "}
                      with this token on the{" "}
                      <Link
                        href="/certificate-application/status"
                        className="underline text-blue-300"
                      >
                        Status &amp; Download page
                      </Link>
                      .
                    </p>
                    <div className="font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800 break-all">
                      {guestToken}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* Subtle Trust Strip */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-blue-600" />
              256-bit Razorpay Checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              Official A4 PDF &amp; QR Code
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Permanent Online Verification
            </span>
          </div>
        </Container>
      </section>
    </>
  );
}
