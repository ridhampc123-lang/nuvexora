"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  IndianRupee,
  Loader2,
  MapPin,
  Monitor,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  internshipOfferApi,
  type InternshipOfferPublicConfig,
  type InternshipOfferRecord,
} from "@/lib/api/internship-offer-api";
import { Button } from "@/components/ui/button";

function toInputDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const SEMESTER_OPTIONS = [
  "1st Semester",
  "2nd Semester",
  "3rd Semester",
  "4th Semester",
  "5th Semester",
  "6th Semester",
  "7th Semester",
  "8th Semester",
  "Final Year / Graduated",
];

export default function InternshipApplyPage() {
  const [config, setConfig] = useState<InternshipOfferPublicConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [submittedOffer, setSubmittedOffer] = useState<InternshipOfferRecord | null>(null);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  const [studentName, setStudentName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [semester, setSemester] = useState("6th Semester");

  const [courseName, setCourseName] = useState("");
  const [durationDays, setDurationDays] = useState<number>(14);
  const [mode, setMode] = useState<"online" | "offline">("online");
  const [showModeOnLetter, setShowModeOnLetter] = useState(true);
  const [timeSlot, setTimeSlot] = useState("");
  const [startDate, setStartDate] = useState(() => toInputDate(new Date()));

  useEffect(() => {
    (async () => {
      try {
        const cfg = await internshipOfferApi.getPublicConfig();
        setConfig(cfg);
        if (cfg.courses?.length) setCourseName(cfg.courses[0]);
        if (cfg.durations?.length) setDurationDays(cfg.durations[0].days);
        if (cfg.timeSlots?.length) {
          const s = cfg.timeSlots[0];
          setTimeSlot(`${s.label} (${s.startTime} - ${s.endTime})`);
        }
        if (!cfg.allowOnline && cfg.allowOffline) setMode("offline");
        if (typeof cfg.showModeOnLetter === "boolean") {
          setShowModeOnLetter(cfg.showModeOnLetter);
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || "Failed to load internship form.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedDuration = useMemo(
    () => config?.durations.find((d) => Number(d.days) === Number(durationDays)) || null,
    [config, durationDays]
  );

  const calculatedEndDateLabel = useMemo(
    () => (startDate && selectedDuration ? addDays(startDate, selectedDuration.days) : "—"),
    [startDate, selectedDuration]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !studentName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !collegeName.trim() ||
      !fieldOfStudy.trim() ||
      !semester.trim() ||
      !courseName ||
      !timeSlot
    ) {
      toast.error("Please fill all required personal, academic, and internship details.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await internshipOfferApi.applyPublic({
        studentName: studentName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        collegeName: collegeName.trim(),
        semester: semester.trim(),
        fieldOfStudy: fieldOfStudy.trim(),
        courseName,
        durationDays,
        mode,
        showModeOnLetter,
        timeSlot,
        startDate,
      });
      setSubmittedOffer(result.offer);
      setRazorpayConfigured(result.razorpayConfigured);
      if (result.offer.paymentStatus === "free" || result.offer.paymentStatus === "paid") {
        toast.success("Official Enrollment & Joining Letter generated!");
      } else if (result.razorpayConfigured && result.offer.downloadToken) {
        // Open Razorpay Checkout immediately on first click!
        await openRazorpayCheckout(result.offer);
      } else {
        toast.info("Registration saved! Complete fee payment to unlock your Offer Letter.");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  const openRazorpayCheckout = async (offerToPay: InternshipOfferRecord) => {
    if (!offerToPay.downloadToken) return;
    setPaying(true);
    try {
      const order = await internshipOfferApi.createRazorpayOrder(
        offerToPay.offerNumber,
        offerToPay.downloadToken
      );

      // Load Razorpay checkout script dynamically if not present
      if (typeof window !== "undefined" && !(window as any).Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
          document.body.appendChild(script);
        });
      }

      const RazorpayCtor = (window as any).Razorpay;
      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: config?.organizationName || "Softverra Technologies",
        description: `Industrial Training & Internship (${offerToPay.durationLabel})`,
        order_id: order.orderId,
        prefill: {
          name: offerToPay.studentName,
          email: offerToPay.email,
          contact: offerToPay.phone,
        },
        handler: async (resp: any) => {
          try {
            const verified = await internshipOfferApi.verifyRazorpayPayment(
              offerToPay.offerNumber,
              {
                token: offerToPay.downloadToken!,
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }
            );
            setSubmittedOffer(verified);
            toast.success("Payment verified! Your Offer Letter is now unlocked.");
          } catch (err: any) {
            toast.error(err?.response?.data?.message || "Payment verification failed.");
          }
        },
      });
      rzp.open();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not initiate payment.");
    } finally {
      setPaying(false);
    }
  };

  const handlePayWithRazorpay = async () => {
    if (!submittedOffer) return;
    await openRazorpayCheckout(submittedOffer);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  if (config && !config.isAcceptingApplications) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-3">
        <GraduationCap className="w-10 h-10 text-blue-600 mx-auto" />
        <h1 className="text-2xl font-extrabold">Applications Currently Paused</h1>
        <p className="text-sm text-muted-foreground">
          Internship registrations are temporarily closed. Please contact the studio administrator.
        </p>
      </div>
    );
  }

  return (
    <section className="py-10 sm:py-16 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Executive Header Banner */}
        <div className="rounded-3xl bg-slate-950 text-white p-6 sm:p-10 shadow-xl border border-slate-800 relative overflow-hidden">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-blue-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{config?.organizationName || "Softverra Technologies"} • Official Enrollment</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Industrial Training &amp; Internship Enrollment
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Submit your academic and program preferences to enroll in our structured Industrial
              Training &amp; Mentorship Program. Your verified Completion Certificate will be issued
              only after fee settlement, attendance, and final project evaluation.
            </p>
          </div>
        </div>

        {submittedOffer ? (
          <div className="rounded-3xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-lg space-y-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Offer Letter Issued — {submittedOffer.offerNumber}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Welcome, <span className="font-semibold">{submittedOffer.studentName}</span>! Your
                  official internship joining letter is ready to download.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-5 text-sm border border-slate-200/70 dark:border-slate-700/70">
              <div>
                <span className="text-xs text-slate-500 block">College &amp; Field</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {submittedOffer.collegeName || "—"}
                </span>
                <span className="text-xs text-slate-500 block">
                  {submittedOffer.fieldOfStudy} ({submittedOffer.semester})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Course / Track</span>
                <span className="font-bold text-slate-900 dark:text-white">{submittedOffer.courseName}</span>
                <span className="text-xs text-slate-500 block">{submittedOffer.durationLabel}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Mode &amp; Time Slot</span>
                <span className="font-bold text-slate-900 dark:text-white capitalize">
                  {submittedOffer.mode}
                </span>
                <span className="text-xs text-slate-500 block">{submittedOffer.timeSlot}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Joining → Completion Date</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  {new Date(submittedOffer.startDate).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  →{" "}
                  {new Date(submittedOffer.endDate).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Program Fee</span>
                <span className="font-extrabold text-emerald-600 text-base">
                  {submittedOffer.amountInr > 0
                    ? `₹${submittedOffer.amountInr.toLocaleString("en-IN")}`
                    : "Free"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {submittedOffer.paymentStatus === "paid" || submittedOffer.paymentStatus === "free" ? (
                <a
                  href={internshipOfferApi.getPublicPdfUrl(
                    submittedOffer.offerNumber,
                    submittedOffer.downloadToken
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-5 py-3 shadow-md transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Offer / Joining Letter PDF</span>
                </a>
              ) : (
                <div className="w-full rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
                      Payment Pending — Offer Letter Locked
                    </div>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                      Complete the ₹{submittedOffer.amountInr.toLocaleString("en-IN")} training fee to
                      unlock &amp; download your Offer Letter.
                      {!razorpayConfigured &&
                        " (Online checkout is currently disabled — share your Offer Ref with Admin to confirm payment.)"}
                    </p>
                  </div>
                  {razorpayConfigured && (
                    <Button
                      type="button"
                      onClick={handlePayWithRazorpay}
                      disabled={paying}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                    >
                      {paying ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <IndianRupee className="w-4 h-4 mr-1" />
                      )}
                      Pay ₹{submittedOffer.amountInr.toLocaleString("en-IN")} &amp; Unlock
                    </Button>
                  )}
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmittedOffer(null)}
              >
                Submit Another Registration
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Section 1: Personal & Academic Details */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    1. Personal &amp; Academic Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Used on your official Joining Letter and academic records.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter your full legal name"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    College / University Name *
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="e.g. Gujarat Technological University / IIT / Parul University"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Field / Branch of Study *
                  </label>
                  <input
                    type="text"
                    required
                    value={fieldOfStudy}
                    onChange={(e) => setFieldOfStudy(e.target.value)}
                    placeholder="e.g. B.Tech CSE, BCA, MCA, B.Sc IT"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Current Semester *
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    {SEMESTER_OPTIONS.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Program & Schedule */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    2. Internship Program &amp; Schedule
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose your domain, duration, training mode, and preferred batch timing.
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                  Internship Course / Domain *
                </label>
                <select
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                >
                  {(config?.courses || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Duration Selection (NO price shown on buttons) */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                  Select Internship Duration *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(config?.durations || []).map((d) => {
                    const active = Number(durationDays) === Number(d.days);
                    return (
                      <button
                        key={`${d.label}-${d.days}`}
                        type="button"
                        onClick={() => setDurationDays(d.days)}
                        className={`rounded-2xl border p-3.5 text-left transition-all ${
                          active
                            ? "border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 ring-2 ring-blue-500/20"
                            : "border-slate-200 dark:border-slate-700 hover:border-blue-300"
                        }`}
                      >
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {d.label}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{d.days} Days Program</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mode & Time Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Training Mode *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {config?.allowOnline !== false && (
                      <button
                        type="button"
                        onClick={() => setMode("online")}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all ${
                          mode === "online"
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <Monitor className="w-4 h-4" />
                        <span>Online</span>
                      </button>
                    )}
                    {config?.allowOffline !== false && (
                      <button
                        type="button"
                        onClick={() => setMode("offline")}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition-all ${
                          mode === "offline"
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <MapPin className="w-4 h-4" />
                        <span>Offline</span>
                      </button>
                    )}
                  </div>
                  {mode === "offline" && config?.officeAddress && (
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Location: {config.officeAddress}
                    </p>
                  )}
                  <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showModeOnLetter}
                      onChange={(e) => setShowModeOnLetter(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Show Online / Offline mode inside Offer Letter PDF</span>
                  </label>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Preferred Time Slot *
                  </label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                    >
                      {(config?.timeSlots || []).map((s) => {
                        const val = `${s.label} (${s.startTime} - ${s.endTime})`;
                        return (
                          <option key={val} value={val}>
                            {val}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Start Date -> Auto End Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/80 dark:border-slate-700">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block mb-1.5">
                    Joining Date (Default Today, or select manually)
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3.5 py-2 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-col justify-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Completion Date (Auto-Calculated)
                  </span>
                  <span className="text-lg font-extrabold text-blue-600 dark:text-blue-400 mt-1">
                    {calculatedEndDateLabel}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {selectedDuration ? `${selectedDuration.days} days from joining date` : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Section 3: Final Summary & Fee Breakdown */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    3. Enrollment Summary &amp; Program Fee
                  </h2>
                  <p className="text-xs text-slate-500">
                    Final fee calculated based on your selected internship program and duration.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4">
                <div>
                  <span className="text-slate-500 block">Track</span>
                  <span className="font-bold text-slate-900 dark:text-white">{courseName || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Duration</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {selectedDuration?.label || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Schedule</span>
                  <span className="font-bold text-slate-900 dark:text-white capitalize">
                    {mode} • {timeSlot || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Dates</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {startDate} → {calculatedEndDateLabel}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">
                      Industrial Training &amp; Mentorship Fee ({selectedDuration?.label || "Selected Plan"})
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {selectedDuration && selectedDuration.priceInr > 0
                        ? `₹${selectedDuration.priceInr.toLocaleString("en-IN")}`
                        : "₹0 (Free)"}
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting || paying}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-7 py-3.5 rounded-xl h-auto text-sm shadow-md"
                >
                  {submitting || paying ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Opening Payment &amp; Generating...
                    </>
                  ) : selectedDuration && selectedDuration.priceInr > 0 ? (
                    <>
                      <IndianRupee className="w-4 h-4 mr-1" />
                      Pay ₹{selectedDuration.priceInr.toLocaleString("en-IN")} &amp; Generate Offer Letter
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4 mr-2" />
                      Confirm &amp; Generate Offer Letter
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
