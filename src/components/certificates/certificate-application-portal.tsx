"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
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

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: Award,
    title: "Choose Your Program",
    desc: "Select your certificate category, program, and duration with transparent fees.",
  },
  {
    step: "02",
    icon: FileCheck2,
    title: "Enter Verified Details",
    desc: "Fill your legal name and details — no existing student account required.",
  },
  {
    step: "03",
    icon: CreditCard,
    title: "Secure Razorpay Pay",
    desc: "Complete 256-bit encrypted checkout via UPI, Cards, or NetBanking.",
  },
  {
    step: "04",
    icon: Zap,
    title: "Instant PDF & QR",
    desc: "Download your print-ready A4 certificate immediately with live QR verification.",
  },
];

const FAQS = [
  {
    q: "Do I need an existing Nuvexora student account to apply?",
    a: "No. Anyone eligible can apply as a guest using their verified email and Indian mobile number. If you already have a Nuvexora account and are logged in, your application automatically links to your account.",
  },
  {
    q: "How quickly is my certificate generated after payment?",
    a: "For instant-issuance programs (Training, Course Completion, Participation, Assessment, Achievement, and Workshop certificates), your official PDF with a unique Certificate ID and QR code is generated immediately after Razorpay payment verification.",
  },
  {
    q: "Are Internship Completion Certificates issued instantly?",
    a: "No. Internship Completion Certificates are strictly reserved for verified Nuvexora interns and require mentor/admin eligibility verification before issuance.",
  },
  {
    q: "How can employers or universities verify my certificate?",
    a: "Every certificate includes a unique Certificate ID (e.g. NUV-CERT-2026-000001) and an embedded QR code linking to nuvexora.com/verify/[certificateNumber] for instant real-time verification.",
  },
];

export function CertificateApplicationPortal() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CertificateCategoryDTO[]>([]);
  const [services, setServices] = useState<CertificateServiceDTO[]>([]);
  const [activeTerms, setActiveTerms] = useState<any>(null);
  const [razorpayConfig, setRazorpayConfig] = useState<any>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedDurationLabel, setSelectedDurationLabel] = useState<string>("");
  const [certificateFormat, setCertificateFormat] = useState<"digital" | "digital_and_hardcopy">("digital");

  // Form fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [achievementDetails, setAchievementDetails] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [docFiles, setDocFiles] = useState<Record<string, File | null>>({});
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Flow states
  const [step, setStep] = useState<"browse" | "form" | "review" | "processing" | "issued">("browse");
  const [submitting, setSubmitting] = useState(false);
  const [applicationResult, setApplicationResult] = useState<any>(null);
  const [guestToken, setGuestToken] = useState<string>("");
  const [issuedCertificate, setIssuedCertificate] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (user) {
      if (!fullName && user.name) setFullName(user.name);
      if (!email && user.email) setEmail(user.email);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    certificateApi
      .getCatalog()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setServices(data.services || []);
        setActiveTerms(data.activeTerms || null);
        setRazorpayConfig(data.razorpay || null);
        if (data.services?.length > 0) {
          const first = data.services[0];
          setSelectedServiceId(first._id);
          const firstDur = first.durations?.find((d: any) => d.isActive);
          if (firstDur) setSelectedDurationLabel(firstDur.label);
        }
      })
      .catch(() => {
        toast.error("Failed to load certificate services.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredServices = useMemo(() => {
    if (selectedCategoryId === "all") return services;
    return services.filter((s) => {
      const catId = typeof s.categoryId === "string" ? s.categoryId : s.categoryId?._id;
      return catId === selectedCategoryId;
    });
  }, [services, selectedCategoryId]);

  const selectedService = useMemo(
    () => services.find((s) => s._id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const selectedDuration = useMemo(
    () => selectedService?.durations?.find((d) => d.label === selectedDurationLabel) || null,
    [selectedService, selectedDurationLabel]
  );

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

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/certificate-application`
      : "https://nuvexora.com/certificate-application";

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      toast.success("Application link copied!");
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleSelectService = (svc: CertificateServiceDTO) => {
    setSelectedServiceId(svc._id);
    const activeDur = svc.durations.find((d) => d.isActive);
    setSelectedDurationLabel(activeDur ? activeDur.label : "");
    setCustomFields({});
    setDocFiles({});
    setStep("form");
    document.getElementById("application-workspace")?.scrollIntoView({ behavior: "smooth" });
  };

  const validateBeforeReview = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    if (!selectedService || !selectedDuration) {
      setErrorMessage("Please select a certificate service and duration.");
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
      setErrorMessage("Start and end dates are required for this certificate.");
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
      setErrorMessage("Please accept the Terms and Conditions to continue.");
      return;
    }
    setStep("review");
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
        name: "Nuvexora Technologies",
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
      setErrorMessage(err?.response?.data?.message || err?.message || "Failed to process application.");
      setSubmitting(false);
      setStep("review");
    }
  };

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {/* Clean Light-Balanced Corporate Hero with Live Certificate Preview */}
      <section className="relative overflow-hidden bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.08),transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(15,23,42,0.04),transparent_55%)]"
        />
        <Container className="relative max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200/80 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Nuvexora Official Credentials
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <Zap className="w-3.5 h-3.5" />
                  Instant PDF &amp; QR Verification
                </span>
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.12]">
                Earn Verified{" "}
                <span className="text-blue-600 dark:text-blue-400">Nuvexora Certificates</span>{" "}
                in Minutes.
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Stand out to recruiters and universities with tamper-evident, QR-verifiable certificates issued by Nuvexora Technologies. Apply as a student or guest and download your official A4 PDF right after payment.
              </p>

              {/* Primary CTA Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  onClick={() => {
                    setStep(selectedService ? "form" : "browse");
                    document
                      .getElementById("application-workspace")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-7 h-12 rounded-xl shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  <span>Apply for Certificate</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>

                <Link href="/certificate-application/status">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-12 rounded-xl font-semibold border-slate-300 dark:border-slate-700"
                  >
                    Track / Download PDF
                  </Button>
                </Link>

                <Link href="/verify">
                  <Button size="lg" variant="ghost" className="h-12 rounded-xl font-semibold">
                    Verify ID
                  </Button>
                </Link>
              </div>

              {/* Sleek Share Strip (Replaced old clunky copy box) */}
              <div className="pt-2 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  Share Portal:
                </span>
                <button
                  type="button"
                  onClick={copyShareUrl}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition cursor-pointer ${
                    copiedUrl
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600"
                  }`}
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUrl ? "Link Copied!" : "Copy Public Link"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Apply for official Nuvexora Technologies Certificates here: ${shareUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 text-xs font-semibold transition"
                >
                  WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    "Nuvexora Technologies Certificate Portal"
                  )}&body=${encodeURIComponent(`Apply for your certificate here: ${shareUrl}`)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 text-xs font-semibold transition"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email
                </a>
              </div>
            </div>

            {/* Right: Live Corporate Certificate Preview Mockup */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-2xl shadow-slate-900/10">
                <div className="rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-gradient-to-br from-white via-slate-50 to-blue-50/40 dark:from-slate-950 dark:to-slate-900 p-6 sm:p-8 relative overflow-hidden">
                  {/* Top accent bar */}
                  <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-slate-900 via-blue-600 to-slate-900" />

                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-extrabold flex items-center justify-center text-sm">
                        N
                      </div>
                      <div>
                        <div className="text-[11px] font-extrabold tracking-widest text-slate-900 dark:text-white uppercase">
                          Nuvexora Technologies
                        </div>
                        <div className="text-[9px] text-slate-500 uppercase tracking-wider">
                          Verified Credential Sample
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      NUV-CERT-2026-000001
                    </span>
                  </div>

                  <div className="text-center space-y-2 py-3">
                    <div className="text-xs font-extrabold tracking-[0.25em] text-blue-600 uppercase">
                      Certificate of Completion
                    </div>
                    <div className="text-[11px] text-slate-500 uppercase tracking-wider">
                      Proudly Presented To
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                      {fullName.trim() || "Your Full Legal Name"}
                    </div>
                    <div className="w-40 h-px bg-slate-300 dark:bg-slate-700 mx-auto my-2" />
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                      For successfully completing{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {selectedService?.courseName || "Full-Stack Web Engineering Program"}
                      </strong>{" "}
                      ({selectedDuration?.label || "4 Weeks"})
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold italic text-slate-800 dark:text-slate-200">
                        Director of Engineering
                      </div>
                      <div className="text-[10px] text-slate-500">Authorized Signatory</div>
                    </div>
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                      <QrCode className="w-7 h-7 text-slate-800 dark:text-slate-200" />
                      <div className="text-[9px] leading-tight text-slate-500 font-semibold">
                        SCAN TO
                        <br />
                        VERIFY
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Step Strip */}
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-5 flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600">
                      Step {item.step}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Main Application Workspace */}
      <section id="application-workspace" className="py-14 bg-slate-50 dark:bg-slate-950/60">
        <Container className="max-w-6xl space-y-10">
          {/* Step Progress */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: "browse", label: "Select Program" },
              { id: "form", label: "Applicant Details" },
              { id: "review", label: "Review & Pay" },
              { id: "issued", label: "Instant Certificate" },
            ].map((s, idx) => {
              const active = step === s.id || (step === "processing" && s.id === "review");
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => {
                    if (s.id === "browse") setStep("browse");
                    if (s.id === "form" && selectedService) setStep("form");
                  }}
                  className={`rounded-xl border px-4 py-3 text-xs font-bold flex items-center gap-2.5 transition text-left ${
                    active
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-16 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
              <p className="text-sm text-slate-600">Loading available certificate programs...</p>
            </div>
          ) : step === "issued" && applicationResult ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
              <div className="bg-emerald-50 border-b border-emerald-200 p-6 sm:p-8 flex items-start gap-4">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 shrink-0" />
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Payment Verified
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {issuedCertificate
                      ? "Your Certificate is Ready!"
                      : "Application Paid & Queued for Verification"}
                  </h2>
                  <p className="text-sm text-slate-700 mt-1">
                    Application Reference:{" "}
                    <span className="font-mono font-bold">{applicationResult.applicationReference}</span>
                  </p>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {issuedCertificate ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center bg-slate-50 border border-slate-200 rounded-2xl p-6">
                    <div className="md:col-span-2 space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-blue-600">
                        Official Certificate Issued
                      </div>
                      <div className="text-xl font-extrabold text-slate-900">
                        {issuedCertificate.recipientName}
                      </div>
                      <div className="text-sm text-slate-700">
                        <strong>Program:</strong> {issuedCertificate.courseName} ({issuedCertificate.durationLabel})
                      </div>
                      <div className="text-sm text-slate-700">
                        <strong>Certificate ID:</strong>{" "}
                        <span className="font-mono font-bold">{issuedCertificate.certificateNumber}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-2">
                        <a
                          href={certificateApi.getGuestDownloadUrl(applicationResult._id, guestToken)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button className="gap-2 bg-blue-600 hover:bg-blue-700 text-white">
                            <Download className="w-4 h-4" />
                            Download Certificate PDF
                          </Button>
                        </a>
                        <Link href={`/verify/${issuedCertificate.certificateNumber}`}>
                          <Button variant="outline" className="gap-2">
                            <ExternalLink className="w-4 h-4" />
                            Open Public Verification
                          </Button>
                        </Link>
                      </div>
                    </div>
                    {issuedCertificate.qrCodeDataUrl && (
                      <div className="text-center bg-white p-4 rounded-xl border border-slate-200">
                        <img
                          src={issuedCertificate.qrCodeDataUrl}
                          alt="Verification QR Code"
                          className="w-32 h-32 mx-auto"
                        />
                        <div className="text-[11px] font-bold text-slate-500 mt-2">
                          Scan to Verify Authenticity
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-sm text-amber-900">
                    Your payment is verified. Because this certificate category requires administrative eligibility review, our team will verify your submitted documents and issue your certificate shortly.
                  </div>
                )}

                {guestToken && (
                  <div className="bg-slate-900 text-slate-100 rounded-xl p-5 text-xs space-y-2">
                    <div className="font-bold text-blue-300 uppercase tracking-wider">
                      Save Your Guest Access Token (For Future Downloads)
                    </div>
                    <p className="text-slate-300">
                      Use your Application Reference (<span className="font-mono">{applicationResult.applicationReference}</span>) and Access Token below on the{" "}
                      <Link href="/certificate-application/status" className="underline text-blue-300">
                        Status &amp; Download page
                      </Link>{" "}
                      anytime.
                    </p>
                    <div className="font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800 break-all">
                      {guestToken}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column */}
              <div className="lg:col-span-8 space-y-6">
                {/* Category Filter */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                      Filter by Certificate Category
                    </h2>
                    <span className="text-xs text-slate-500">{filteredServices.length} programs</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId("all")}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        selectedCategoryId === "all"
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                      }`}
                    >
                      All Categories ({services.length})
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat._id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          selectedCategoryId === cat._id
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>

                {step === "browse" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredServices.map((svc) => {
                      const cat = typeof svc.categoryId === "object" ? svc.categoryId : null;
                      const minPrice = Math.min(
                        ...(svc.durations?.filter((d) => d.isActive).map((d) => d.priceInr) || [0])
                      );
                      const isSelected = selectedServiceId === svc._id;
                      return (
                        <div
                          key={svc._id}
                          className={`group bg-white dark:bg-slate-900 rounded-2xl border p-5 shadow-sm flex flex-col justify-between transition hover:shadow-md ${
                            isSelected
                              ? "border-blue-500 ring-1 ring-blue-500/20"
                              : "border-slate-200 dark:border-slate-800 hover:border-blue-300"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                {cat?.name || "Certificate"}
                              </span>
                              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                ₹{minPrice}+
                              </span>
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition">
                              {svc.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                              {svc.description}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-1.5">
                              {svc.durations
                                .filter((d) => d.isActive)
                                .map((d) => (
                                  <span
                                    key={d.label}
                                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                                  >
                                    {d.label} · ₹{d.priceInr}
                                  </span>
                                ))}
                            </div>
                          </div>
                          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                              {svc.instantIssuance ? (
                                <>
                                  <Zap className="w-3.5 h-3.5 text-emerald-600" />
                                  Instant PDF
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  Verified Review
                                </>
                              )}
                            </span>
                            <Button
                              size="sm"
                              onClick={() => handleSelectService(svc)}
                              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg cursor-pointer"
                            >
                              Apply Now
                              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {step === "form" && selectedService && (
                  <form
                    onSubmit={validateBeforeReview}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                          Application Form
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                          {selectedService.title}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">{selectedService.courseName}</p>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={() => setStep("browse")}>
                        Change Program
                      </Button>
                    </div>

                    {errorMessage && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Full Legal Name (Printed on Certificate) *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Aarav Sharma"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Indian Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="e.g., 9876543210"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Duration *
                        </label>
                        <select
                          value={selectedDurationLabel}
                          onChange={(e) => setSelectedDurationLabel(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 focus:ring-2 focus:ring-blue-600 outline-none"
                        >
                          {selectedService.durations
                            .filter((d) => d.isActive)
                            .map((d) => (
                              <option key={d.label} value={d.label}>
                                {d.label} — ₹{d.priceInr}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    {selectedService.requiresDates && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Program Start Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Program End Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>
                    )}

                    {selectedService.requiredFields?.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {selectedService.requiredFields.map((field) => (
                          <div key={field.key}>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                              {field.label} {field.required ? "*" : ""}
                            </label>
                            <input
                              type={field.type === "url" ? "url" : field.type === "number" ? "number" : "text"}
                              required={field.required}
                              placeholder={field.placeholder}
                              value={customFields[field.key] || ""}
                              onChange={(e) =>
                                setCustomFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedService.requiresAchievementDetails && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                          Achievement / Project Summary (Optional)
                        </label>
                        <textarea
                          rows={3}
                          value={achievementDetails}
                          onChange={(e) => setAchievementDetails(e.target.value)}
                          placeholder="Briefly describe your completed project, assessment score, or key learning outcomes..."
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    )}

                    {selectedService.requiredDocuments?.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Supporting Documents
                        </div>
                        {selectedService.requiredDocuments.map((doc) => (
                          <div
                            key={doc.key}
                            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                          >
                            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                              {doc.label} {doc.required ? "*" : ""} (Max {doc.maxSizeMb}MB)
                            </label>
                            <div className="flex items-center gap-3">
                              <input
                                type="file"
                                accept={(doc.allowedExtensions || [".pdf", ".png", ".jpg"]).join(",")}
                                onChange={(e) =>
                                  setDocFiles((prev) => ({
                                    ...prev,
                                    [doc.key]: e.target.files?.[0] || null,
                                  }))
                                }
                                className="text-xs text-slate-600"
                              />
                              <Upload className="w-4 h-4 text-slate-400" />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                      {activeTerms && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line max-h-28 overflow-y-auto pr-2">
                          <strong className="text-slate-800 dark:text-slate-200">
                            {activeTerms.title} ({activeTerms.version}):
                          </strong>
                          {"\n"}
                          {activeTerms.content}
                        </div>
                      )}
                      <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          I confirm that all submitted details are accurate and I accept the Nuvexora Certificate Terms &amp; Conditions.
                        </span>
                      </label>
                    </div>

                    <div className="flex justify-end gap-3">
                      <Button type="button" variant="outline" onClick={() => setStep("browse")}>
                        Back
                      </Button>
                      <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                        Review &amp; Proceed to Payment
                      </Button>
                    </div>
                  </form>
                )}

                {(step === "review" || step === "processing") && selectedService && selectedDuration && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-4">
                      Review Application &amp; Complete Payment
                    </h2>

                    {errorMessage && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm">
                      <div>
                        <div className="text-xs text-slate-500">Applicant Name</div>
                        <div className="font-bold text-slate-900 dark:text-white">{fullName}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Email &amp; Mobile</div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {email} · {mobile}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Selected Certificate</div>
                        <div className="font-bold text-slate-900 dark:text-white">{selectedService.title}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Duration</div>
                        <div className="font-bold text-slate-900 dark:text-white">{selectedDuration.label}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800">
                      <div>
                        <div className="text-xs font-bold uppercase text-blue-700 dark:text-blue-300">
                          Total Payable Fee
                        </div>
                        <div className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
                          Secured via Razorpay · Server-verified pricing
                        </div>
                      </div>
                      <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                        ₹{calculatedFeeInr}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => setStep("form")}
                      >
                        Edit Details
                      </Button>
                      <Button
                        type="button"
                        size="lg"
                        disabled={submitting}
                        onClick={handleSubmitAndPay}
                        className="bg-blue-600 hover:bg-blue-700 text-white gap-2 font-bold"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            Pay ₹{calculatedFeeInr} with Razorpay
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Summary & Trust */}
              <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                    <Sparkles className="w-4 h-4" />
                    <span>Selected Program</span>
                  </div>
                  {selectedService ? (
                    <>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {selectedService.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {selectedService.eligibilityRequirements}
                      </p>
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
                        <span className="text-slate-600 dark:text-slate-400">Duration</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {selectedDuration?.label || "Select"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-600 dark:text-slate-400">Total Fee</span>
                        <span className="text-xl font-extrabold text-blue-600">₹{calculatedFeeInr}</span>
                      </div>
                      {step === "browse" && (
                        <Button
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                          onClick={() => setStep("form")}
                        >
                          Continue with Selected Program
                        </Button>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">Select a certificate program to view pricing.</p>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Why Nuvexora Credentials?</span>
                  </div>
                  <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-2.5">
                    <li className="flex items-start gap-2">
                      <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <span>256-bit encrypted Razorpay checkout with backend signature verification.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <span>Print-ready A4 landscape PDF with unique ID &amp; QR code.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Permanent public verification URL for LinkedIn &amp; resumes.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Accordion FAQ */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2 mb-6">
              <HelpCircle className="w-5 h-5 text-blue-600" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {FAQS.map((item, i) => {
                const isOpen = openFaq === i;
                return (
                  <div key={item.q} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pr-6">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
