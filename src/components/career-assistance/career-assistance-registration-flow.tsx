"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { siteConfig } from "@/config/site";
import {
  createCareerAssistanceOrder,
  getCareerAssistanceErrorMessage,
  getCareerAssistanceStatus,
  recordCareerAssistancePaymentFailure,
  saveCareerAssistanceDraft,
  verifyCareerAssistancePayment,
} from "@/lib/api/career-assistance-api";
import { useCareerAssistancePublicConfigQuery } from "@/hooks/use-career-assistance-queries";
import type {
  CareerAssistanceFormFieldConfig,
  CareerAssistanceFormStepConfig,
  CareerAssistanceFormValues,
  CareerStatusOption,
  PublicRegistrationSummary,
} from "@/types/career-assistance";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, callback: (resp: any) => void) => void;
    };
  }
}

const DRAFT_STORAGE_KEY = "nuvexora_career_assistance_dynamic_draft_v2";

const FALLBACK_STEPS: CareerAssistanceFormStepConfig[] = [
  {
    stepId: "personal_info",
    title: "Basic Details",
    subtitle: "Tell us who you are and how our team can reach you.",
    enabled: true,
    order: 0,
    fields: [
      { fieldKey: "fullName", label: "Full Name", placeholder: "Enter your full name", type: "text", required: true, enabled: true, isSystemCore: true, options: [], order: 0 },
      { fieldKey: "email", label: "Email Address", placeholder: "you@example.com", type: "email", required: true, enabled: true, isSystemCore: true, options: [], order: 1 },
      { fieldKey: "phone", label: "Mobile Number (India)", placeholder: "10-digit mobile number", type: "phone", required: true, enabled: true, isSystemCore: true, options: [], order: 2 },
      { fieldKey: "whatsapp", label: "WhatsApp Number (Optional)", placeholder: "Leave blank if same as mobile", type: "phone", required: false, enabled: true, options: [], order: 3 },
      { fieldKey: "city", label: "Current City", placeholder: "e.g. Bengaluru, Pune, Ahmedabad", type: "text", required: true, enabled: true, options: [], order: 4 },
      {
        fieldKey: "state",
        label: "State",
        placeholder: "Select your state",
        type: "select",
        required: true,
        enabled: true,
        options: [
          "Andhra Pradesh", "Bihar", "Delhi (NCT)", "Gujarat", "Haryana", "Karnataka", "Kerala",
          "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu",
          "Telangana", "Uttar Pradesh", "West Bengal", "Other",
        ],
        order: 5,
      },
    ],
  },
  {
    stepId: "education",
    title: "Education",
    subtitle: "Quickly tap your qualification — no lengthy typing needed.",
    enabled: true,
    order: 1,
    fields: [
      {
        fieldKey: "highestQualification",
        label: "Highest Qualification",
        type: "pills",
        required: true,
        enabled: true,
        allowOther: true,
        options: ["B.Tech / B.E.", "BCA", "MCA", "B.Sc (CS / IT)", "M.Sc (CS / IT)", "Diploma in Engineering", "MBA / PGDM", "B.Com / BBA / BA"],
        order: 0,
      },
      {
        fieldKey: "passingYear",
        label: "Passing Year",
        type: "select",
        required: false,
        enabled: true,
        options: ["2027", "2026", "2025", "2024", "2023", "2022", "2021", "2020"],
        order: 1,
      },
      {
        fieldKey: "currentEducationStatus",
        label: "Education Status",
        type: "pills",
        required: false,
        enabled: true,
        options: ["Graduated / Completed", "Final Year Student", "Pre-Final Year Student", "Pursuing Post-Graduation", "Working Professional"],
        order: 2,
      },
      { fieldKey: "collegeUniversity", label: "College / University (Optional)", placeholder: "Institution name", type: "text", required: false, enabled: true, options: [], order: 3 },
    ],
  },
  {
    stepId: "career_goal",
    title: "Career Goal",
    subtitle: "Pick your current status and target role with one tap.",
    enabled: true,
    order: 2,
    fields: [
      {
        fieldKey: "careerStatus",
        label: "Current Career Status",
        type: "pills",
        required: true,
        enabled: true,
        options: ["Student", "Fresher", "Currently Employed", "Unemployed", "Looking for Career Change"],
        order: 0,
      },
      {
        fieldKey: "desiredRole",
        label: "Desired Job Role",
        type: "pills",
        required: true,
        enabled: true,
        allowOther: true,
        options: ["Full-Stack Developer", "Frontend Developer", "Backend Developer", "Software Engineer / SDE", "Mobile App Developer", "UI/UX Designer", "QA / Software Tester", "Data Analyst / Data Scientist", "Cloud / DevOps Engineer", "AI / ML Engineer"],
        order: 1,
      },
      {
        fieldKey: "preferredIndustry",
        label: "Preferred Industry",
        type: "select",
        required: false,
        enabled: true,
        options: ["IT Services & Consulting", "SaaS & Product Startups", "FinTech", "E-Commerce", "EdTech / HealthTech", "Open to Any Tech Industry"],
        order: 2,
      },
      {
        fieldKey: "experience",
        label: "Total Work Experience",
        type: "pills",
        required: false,
        enabled: true,
        options: ["0 Years (Fresher)", "Less than 1 Year", "1 – 2 Years", "2 – 4 Years", "4+ Years"],
        order: 3,
      },
    ],
  },
  {
    stepId: "challenges",
    title: "Your Challenges",
    subtitle: "Select what is holding you back — we will focus our review there.",
    enabled: true,
    order: 3,
    fields: [
      {
        fieldKey: "careerChallenges",
        label: "What is the biggest challenge you are currently facing?",
        type: "multi_select",
        required: true,
        enabled: true,
        options: [
          "Resume is not getting shortlisted.",
          "Difficulty clearing HR interviews.",
          "Technical interview difficulties.",
          "Weak communication skills.",
          "Lack of practical project experience.",
          "Lack of portfolio or GitHub projects.",
          "Unable to identify suitable job opportunities.",
          "Confused about career direction.",
          "Other.",
        ],
        order: 0,
      },
      {
        fieldKey: "expectedGuidanceOptions",
        label: "What kind of guidance do you want from Softverra?",
        type: "multi_select",
        required: false,
        enabled: true,
        options: [
          "Resume & ATS Review",
          "Technical Interview Preparation",
          "HR Interview & Communication Tips",
          "GitHub & Project Portfolio Review",
          "Skill Gap & Career Roadmap",
          "Job Search & Shortlisting Strategy",
        ],
        order: 1,
      },
      {
        fieldKey: "careerProblemDescription",
        label: "Briefly share any additional details about your problem",
        placeholder: "e.g. Applied to 25+ roles without interview calls...",
        type: "textarea",
        required: true,
        enabled: true,
        options: [],
        order: 2,
      },
    ],
  },
  {
    stepId: "documents_links",
    title: "Resume & Links",
    subtitle: "Upload your resume privately so our team can review it before calling you.",
    enabled: true,
    order: 4,
    fields: [
      { fieldKey: "resume", label: "Resume / CV (PDF, DOC, or DOCX — Max 5 MB)", helperText: "Stored privately. Never exposed on public URLs.", type: "file_upload", required: true, enabled: true, isSystemCore: true, options: [], order: 0 },
      { fieldKey: "linkedinUrl", label: "LinkedIn Profile URL (Optional)", placeholder: "https://www.linkedin.com/in/your-profile", type: "url", required: false, enabled: true, options: [], order: 1 },
      { fieldKey: "githubUrl", label: "GitHub URL (Optional)", placeholder: "https://github.com/your-username", type: "url", required: false, enabled: true, options: [], order: 2 },
      { fieldKey: "portfolioUrl", label: "Portfolio URL (Optional)", placeholder: "https://your-portfolio.com", type: "url", required: false, enabled: true, options: [], order: 3 },
    ],
  },
];

const QUICK_PROBLEM_STARTERS = [
  "Applying regularly on job portals, but my resume is not getting shortlisted.",
  "Getting interview calls occasionally, but struggling to clear technical rounds.",
  "Not sure which projects or skills to highlight for my target job role.",
  "Facing difficulty explaining my projects and skills clearly in HR interviews.",
];

const INITIAL_CONSENTS = {
  privacyPolicyAccepted: false,
  termsAccepted: false,
  programTermsAccepted: false,
  refundPolicyAccepted: false,
  contactConsentAccepted: false,
};

function normalizeIndianDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function isValidHttpUrl(val: string): boolean {
  if (!val.trim()) return true;
  try {
    const u = new URL(val.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CareerAssistanceRegistrationFlow() {
  const { data: publicConfig } = useCareerAssistancePublicConfigQuery();
  const activeSteps = useMemo<CareerAssistanceFormStepConfig[]>(() => {
    const configured = publicConfig?.formSteps;
    if (Array.isArray(configured) && configured.length > 0) {
      return configured
        .filter((s) => s.enabled !== false)
        .sort((a, b) => a.order - b.order)
        .map((s) => ({
          ...s,
          fields: (s.fields || [])
            .filter((f) => f.enabled !== false)
            .sort((a, b) => a.order - b.order),
        }));
    }
    return FALLBACK_STEPS;
  }, [publicConfig?.formSteps]);

  const totalStepCount = activeSteps.length + 1; // Dynamic steps + Final Review & Pay step
  const reviewStepIndex = activeSteps.length;

  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({
    careerStatus: "Fresher",
  });
  const [otherInputs, setOtherInputs] = useState<Record<string, string>>({});
  const [consents, setConsents] = useState(INITIAL_CONSENTS);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const formStartedAtRef = useRef<number>(Date.now());

  const [draftMeta, setDraftMeta] = useState<{
    registrationId: string;
    registrationReference: string;
    accessToken: string;
    resumeName: string | null;
  } | null>(null);
  const draftMetaRef = useRef(draftMeta);
  draftMetaRef.current = draftMeta;
  const syncLockRef = useRef<Promise<void> | null>(null);

  const [stepError, setStepError] = useState<string | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    type: "failed" | "cancelled" | "pending" | "unconfigured";
    message: string;
  } | null>(null);
  const [confirmedReg, setConfirmedReg] = useState<PublicRegistrationSummary | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Restore non-sensitive draft answers from localStorage (consents NEVER pre-checked)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.answers && typeof parsed.answers === "object") {
          setAnswers((prev) => ({ ...prev, ...parsed.answers }));
        }
        if (parsed?.otherInputs && typeof parsed.otherInputs === "object") {
          setOtherInputs(parsed.otherInputs);
        }
        if (parsed?.draftMeta?.registrationId && parsed?.draftMeta?.accessToken) {
          setDraftMeta(parsed.draftMeta);
        }
      }
    } catch {
      // ignore invalid stored draft
    }
  }, []);

  useEffect(() => {
    if (confirmedReg) return;
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ answers, otherInputs, draftMeta })
      );
    } catch {
      // ignore storage quota
    }
  }, [answers, otherInputs, draftMeta, confirmedReg]);

  useEffect(() => {
    if (stepIdx > reviewStepIndex) {
      setStepIdx(reviewStepIndex);
    }
  }, [stepIdx, reviewStepIndex]);

  const setFieldValue = useCallback((fieldKey: string, val: any) => {
    setStepError(null);
    setAnswers((prev) => ({ ...prev, [fieldKey]: val }));
  }, []);

  const getResolvedFieldValue = useCallback(
    (field: CareerAssistanceFormFieldConfig) => {
      const val = answers[field.fieldKey];
      if (val === "__OTHER__") {
        return (otherInputs[field.fieldKey] || "").trim();
      }
      return val;
    },
    [answers, otherInputs]
  );

  const validateSingleField = (field: CareerAssistanceFormFieldConfig): string | null => {
    if (field.type === "file_upload" || field.fieldKey === "resume") {
      if (field.required && !resumeFile && !draftMeta?.resumeName) {
        return `Please upload your ${field.label}.`;
      }
      return null;
    }

    const val = getResolvedFieldValue(field);

    if (field.type === "multi_select") {
      const arr = Array.isArray(val) ? val : [];
      if (field.required && arr.length === 0) {
        return `Please select at least one option for "${field.label}".`;
      }
      return null;
    }

    const str = typeof val === "string" ? val.trim() : String(val ?? "").trim();

    if (field.required && !str) {
      return `Please fill or select "${field.label}".`;
    }
    if (!str) return null;

    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
      return "Please enter a valid Email Address.";
    }
    if (field.type === "phone" && !/^[6-9]\d{9}$/.test(normalizeIndianDigits(str))) {
      return `Please enter a valid 10-digit Indian number for "${field.label}".`;
    }
    if (field.type === "url" && !isValidHttpUrl(str)) {
      return `"${field.label}" must start with http:// or https://.`;
    }
    return null;
  };

  const validateStepAt = (idx: number): string | null => {
    if (idx < activeSteps.length) {
      const step = activeSteps[idx];
      for (const field of step.fields) {
        const err = validateSingleField(field);
        if (err) return err;
      }
      return null;
    }

    // Review & Consent step
    if (
      !consents.privacyPolicyAccepted ||
      !consents.termsAccepted ||
      !consents.programTermsAccepted ||
      !consents.refundPolicyAccepted ||
      !consents.contactConsentAccepted
    ) {
      return "Please tick all five consent acknowledgments before proceeding to payment.";
    }
    return null;
  };

  const syncPartialDraftToBackend = useCallback(
    async (completedStepNumber: number, stepTitle: string, overrideResumeFile?: File | null) => {
      const payload = buildPayloadValues();
      if (
        payload.fullName.length < 2 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
        !/^[6-9]\d{9}$/.test(normalizeIndianDigits(payload.phone))
      ) {
        return;
      }

      const runSync = async () => {
        try {
          const currentMeta = draftMetaRef.current;
          const fileToUpload = overrideResumeFile !== undefined ? overrideResumeFile : resumeFile;
          const saved = await saveCareerAssistanceDraft({
            values: payload,
            resumeFile: fileToUpload,
            registrationId: currentMeta?.registrationId,
            accessToken: currentMeta?.accessToken,
            formStartedAt: formStartedAtRef.current,
            website: honeypot,
            lastCompletedStep: completedStepNumber,
            lastStepTitle: stepTitle,
            isPartialDraft: true,
          });
          const nextMeta = {
            registrationId: saved.registrationId,
            registrationReference: saved.registrationReference,
            accessToken: saved.accessToken || currentMeta?.accessToken || "",
            resumeName:
              saved.resumeName || fileToUpload?.name || currentMeta?.resumeName || null,
          };
          draftMetaRef.current = nextMeta;
          setDraftMeta(nextMeta);
          if (fileToUpload && saved.hasResume) {
            setResumeFile(null);
          }
        } catch (err: any) {
          if (err?.response?.status === 409) {
            const msg = getCareerAssistanceErrorMessage(
              err,
              "A verified registration already exists for this email or phone."
            );
            setStepError(msg);
            toast.error(msg);
          }
        }
      };

      const chained = (syncLockRef.current || Promise.resolve()).then(runSync);
      syncLockRef.current = chained;
      await chained;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answers, otherInputs, consents, resumeFile, honeypot, activeSteps]
  );

  const handleNext = () => {
    const err = validateStepAt(stepIdx);
    if (err) {
      setStepError(err);
      toast.error(err);
      return;
    }
    const completedStep = activeSteps[stepIdx];
    setStepError(null);
    setStepIdx((s) => Math.min(reviewStepIndex, s + 1));

    if (completedStep) {
      void syncPartialDraftToBackend(stepIdx + 1, completedStep.title);
    }
  };

  const handleResumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop() || "";
    if (!["pdf", "doc", "docx"].includes(ext)) {
      toast.error("Only PDF, DOC, or DOCX files are accepted.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Resume file size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }
    setStepError(null);
    setResumeFile(file);
    const currentStep = activeSteps[stepIdx];
    if (currentStep) {
      void syncPartialDraftToBackend(stepIdx + 1, currentStep.title, file);
    }
  };

  const buildPayloadValues = (): CareerAssistanceFormValues => {
    const resolved: Record<string, any> = {};
    const customAnswers: Record<string, any> = {};

    const coreKeys = new Set([
      "fullName",
      "email",
      "phone",
      "whatsapp",
      "city",
      "state",
      "highestQualification",
      "collegeUniversity",
      "passingYear",
      "currentEducationStatus",
      "additionalCertifications",
      "careerStatus",
      "desiredRole",
      "preferredIndustry",
      "experience",
      "currentEmploymentStatus",
      "careerChallenges",
      "careerProblemDescription",
      "expectedGuidance",
      "expectedGuidanceOptions",
      "linkedinUrl",
      "githubUrl",
      "portfolioUrl",
      "resume",
    ]);

    for (const step of activeSteps) {
      for (const field of step.fields) {
        if (field.type === "file_upload") continue;
        const val = getResolvedFieldValue(field);
        resolved[field.fieldKey] = val;
        if (!coreKeys.has(field.fieldKey)) {
          customAnswers[field.label] = val;
        }
      }
    }

    const expectedOpts = Array.isArray(resolved.expectedGuidanceOptions)
      ? resolved.expectedGuidanceOptions
      : [];
    const expectedText = [
      expectedOpts.length > 0 ? expectedOpts.join(", ") : "",
      typeof resolved.expectedGuidance === "string" ? resolved.expectedGuidance : "",
    ]
      .filter(Boolean)
      .join(" — ");

    const validCareerStatuses: CareerStatusOption[] = [
      "Student",
      "Fresher",
      "Currently Employed",
      "Unemployed",
      "Looking for Career Change",
    ];
    const careerStatus: CareerStatusOption = validCareerStatuses.includes(resolved.careerStatus)
      ? resolved.careerStatus
      : "Fresher";

    return {
      fullName: String(resolved.fullName || "").trim(),
      email: String(resolved.email || "").trim(),
      phone: String(resolved.phone || "").trim(),
      whatsapp: String(resolved.whatsapp || "").trim(),
      city: String(resolved.city || "").trim(),
      state: String(resolved.state || "").trim(),
      highestQualification: String(resolved.highestQualification || "").trim(),
      collegeUniversity: String(resolved.collegeUniversity || "").trim(),
      passingYear: String(resolved.passingYear || "").trim(),
      currentEducationStatus: String(resolved.currentEducationStatus || "").trim(),
      additionalCertifications: String(resolved.additionalCertifications || "").trim(),
      careerStatus,
      desiredRole: String(resolved.desiredRole || "").trim(),
      preferredIndustry: String(resolved.preferredIndustry || "").trim(),
      experience: String(resolved.experience || "").trim(),
      currentEmploymentStatus: String(resolved.currentEmploymentStatus || "").trim(),
      technicalSkills: [],
      programmingLanguages: [],
      frameworksTechnologies: [],
      nonTechnicalSkills: [],
      relevantTools: [],
      careerChallenges: Array.isArray(resolved.careerChallenges) ? resolved.careerChallenges : [],
      careerProblemDescription: String(resolved.careerProblemDescription || "").trim(),
      expectedGuidance: expectedText,
      dynamicAnswers: customAnswers,
      linkedinUrl: String(resolved.linkedinUrl || "").trim(),
      githubUrl: String(resolved.githubUrl || "").trim(),
      portfolioUrl: String(resolved.portfolioUrl || "").trim(),
      consentRecords: consents,
    };
  };

  const handleProceedToPayment = async () => {
    for (let i = 0; i <= reviewStepIndex; i++) {
      const err = validateStepAt(i);
      if (err) {
        setStepError(err);
        toast.error(err);
        if (i < reviewStepIndex) setStepIdx(i);
        return;
      }
    }

    setIsProcessingPayment(true);
    setPaymentFeedback(null);
    setStepError(null);

    try {
      if (syncLockRef.current) {
        await syncLockRef.current;
      }
      const currentMeta = draftMetaRef.current;
      const values = buildPayloadValues();
      const savedDraft = await saveCareerAssistanceDraft({
        values,
        resumeFile,
        registrationId: currentMeta?.registrationId,
        accessToken: currentMeta?.accessToken,
        formStartedAt: formStartedAtRef.current,
        website: honeypot,
        lastCompletedStep: activeSteps.length,
        lastStepTitle: "Ready for Payment",
        isPartialDraft: false,
      });

      const activeRegId = savedDraft.registrationId;
      const activeToken = savedDraft.accessToken || draftMeta?.accessToken || "";
      const activeRef = savedDraft.registrationReference;

      setDraftMeta({
        registrationId: activeRegId,
        registrationReference: activeRef,
        accessToken: activeToken,
        resumeName: savedDraft.resumeName || resumeFile?.name || draftMeta?.resumeName || null,
      });
      if (resumeFile && savedDraft.hasResume) {
        setResumeFile(null);
      }

      const orderData = await createCareerAssistanceOrder({
        registrationId: activeRegId,
        accessToken: activeToken,
      });

      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        setPaymentFeedback({
          type: "failed",
          message:
            "Unable to load Razorpay Checkout. Please check your internet connection and retry.",
        });
        setIsProcessingPayment(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Softverra Technologies",
        description: "Career Assistance Program – One-Time Fee",
        order_id: orderData.orderId,
        prefill: orderData.prefill,
        notes: {
          registrationReference: orderData.registrationReference,
          program: orderData.programName,
        },
        theme: { color: "#2563eb" },
        modal: {
          ondismiss: async () => {
            await recordCareerAssistancePaymentFailure({
              registrationId: activeRegId,
              accessToken: activeToken,
              razorpay_order_id: orderData.orderId,
              reason: "Candidate closed Razorpay checkout before completing payment.",
              status: "PAYMENT_FAILED",
            }).catch(() => {});
            setPaymentFeedback({
              type: "cancelled",
              message:
                "Checkout was closed before payment. Your details are saved—click Retry Payment whenever ready.",
            });
            setIsProcessingPayment(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verification = await verifyCareerAssistancePayment({
              registrationId: activeRegId,
              accessToken: activeToken,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verification.verified) {
              setConfirmedReg(verification.registration);
              localStorage.removeItem(DRAFT_STORAGE_KEY);
              toast.success("Payment verified! Your registration is confirmed.");
            } else if (verification.pending) {
              setPaymentFeedback({
                type: "pending",
                message:
                  "Payment authorized and awaiting final confirmation. Click 'Check Verification Status' below.",
              });
            }
          } catch (verifyErr) {
            setPaymentFeedback({
              type: "failed",
              message: getCareerAssistanceErrorMessage(
                verifyErr,
                "Payment verification failed. Please retry or contact contact@softverra.tech."
              ),
            });
          } finally {
            setIsProcessingPayment(false);
          }
        },
      });

      rzp.on("payment.failed", async (failResp: any) => {
        const desc =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          "Payment could not be completed.";
        await recordCareerAssistancePaymentFailure({
          registrationId: activeRegId,
          accessToken: activeToken,
          razorpay_order_id: orderData.orderId,
          razorpay_payment_id: failResp?.error?.metadata?.payment_id,
          reason: desc,
          status: "PAYMENT_FAILED",
        }).catch(() => {});

        setPaymentFeedback({
          type: "failed",
          message: `Payment failed: ${desc}. Your details are saved—click Retry Payment below.`,
        });
        setIsProcessingPayment(false);
      });

      rzp.open();
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = getCareerAssistanceErrorMessage(
        err,
        "Unable to initiate payment right now. Please try again."
      );
      if (status === 503) {
        setPaymentFeedback({ type: "unconfigured", message: msg });
      } else {
        setStepError(msg);
      }
      toast.error(msg);
      setIsProcessingPayment(false);
    }
  };

  const handleCheckPendingStatus = async () => {
    if (!draftMeta) return;
    setCheckingStatus(true);
    try {
      const res = await getCareerAssistanceStatus(
        draftMeta.registrationReference,
        draftMeta.accessToken
      );
      if (res.registration.paymentStatus === "PAYMENT_VERIFIED") {
        setConfirmedReg(res.registration);
        setPaymentFeedback(null);
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        toast.success("Payment verified and registration confirmed!");
      } else {
        toast.info(`Current status: ${res.registration.paymentStatus}.`);
      }
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Unable to check status."));
    } finally {
      setCheckingStatus(false);
    }
  };

  if (confirmedReg && confirmedReg.paymentStatus === "PAYMENT_VERIFIED") {
    return (
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-950 p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            Payment Verified & Submitted
          </span>
          <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Your Career Assistance Registration Is Confirmed!
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
            Thank you, <strong>{confirmedReg.fullName}</strong>. Our team will review your resume
            and profile and contact you shortly.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Candidate Name</p>
            <p className="font-bold text-slate-900 dark:text-white mt-0.5">{confirmedReg.fullName}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Registration Reference</p>
            <p className="font-mono font-bold text-blue-600 dark:text-blue-400 mt-0.5">{confirmedReg.registrationReference}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Payment Amount</p>
            <p className="font-bold text-emerald-600 mt-0.5">₹{confirmedReg.amountInr} INR (Paid)</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Payment Reference</p>
            <p className="font-mono text-xs font-bold text-slate-900 dark:text-white mt-1 break-all">
              {confirmedReg.razorpayPaymentId || confirmedReg.razorpayOrderId}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <p className="font-bold text-slate-900 dark:text-white">What Happens Next?</p>
          <p>1. Our mentor team reviews your resume and selected challenges within 2–4 business days.</p>
          <p>2. We contact you via email ({confirmedReg.email}), phone, or WhatsApp for your personalized guidance interaction.</p>
          <p className="text-xs text-slate-500 pt-1">
            Questions? Write to {siteConfig.contactEmail} or call {siteConfig.contactPhone}.
          </p>
        </div>
      </div>
    );
  }

  const currentStep = stepIdx < activeSteps.length ? activeSteps[stepIdx] : null;

  const renderField = (field: CareerAssistanceFormFieldConfig) => {
    const val = answers[field.fieldKey];

    if (field.type === "file_upload" || field.fieldKey === "resume") {
      return (
        <div key={field.fieldKey} className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            {field.label} {field.required ? "*" : ""}
          </label>
          <div className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-6 text-center space-y-2">
            <Upload className="w-6 h-6 mx-auto text-blue-600" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {resumeFile
                ? resumeFile.name
                : draftMeta?.resumeName
                ? `Uploaded: ${draftMeta.resumeName}`
                : "Tap to upload your Resume / CV (PDF, DOC, DOCX)"}
            </div>
            {field.helperText && <p className="text-xs text-slate-500">{field.helperText}</p>}
            <div className="pt-1">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold cursor-pointer hover:opacity-90">
                <FileText className="w-3.5 h-3.5" />
                <span>{resumeFile || draftMeta?.resumeName ? "Replace Resume" : "Choose File"}</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleResumeChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>
      );
    }

    if (field.type === "pills") {
      const selectedStr = typeof val === "string" ? val : "";
      return (
        <div key={field.fieldKey} className="space-y-2.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
            {field.label} {field.required ? "*" : ""}
          </label>
          <div className="flex flex-wrap gap-2">
            {(field.options || []).map((opt) => {
              const active = selectedStr === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFieldValue(field.fieldKey, opt)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                      : "bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  <span>{opt}</span>
                </button>
              );
            })}
            {field.allowOther && (
              <button
                type="button"
                onClick={() => setFieldValue(field.fieldKey, "__OTHER__")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  selectedStr === "__OTHER__"
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400"
                }`}
              >
                Other (Specify)
              </button>
            )}
          </div>
          {field.allowOther && selectedStr === "__OTHER__" && (
            <Input
              value={otherInputs[field.fieldKey] || ""}
              onChange={(e) =>
                setOtherInputs((prev) => ({ ...prev, [field.fieldKey]: e.target.value }))
              }
              placeholder={`Enter your ${field.label.toLowerCase()}`}
              className="mt-2"
            />
          )}
        </div>
      );
    }

    if (field.type === "select") {
      const selectedStr = typeof val === "string" ? val : "";
      return (
        <div key={field.fieldKey} className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
            {field.label} {field.required ? "*" : ""}
          </label>
          <select
            value={selectedStr}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
          >
            <option value="">{field.placeholder || `Select ${field.label}`}</option>
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === "multi_select") {
      const selectedArr: string[] = Array.isArray(val) ? val : [];
      return (
        <div key={field.fieldKey} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {field.label} {field.required ? "*" : ""}
            </label>
            <span className="text-[11px] text-slate-500">{selectedArr.length} selected</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(field.options || []).map((opt) => {
              const checked = selectedArr.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const next = checked
                      ? selectedArr.filter((x) => x !== opt)
                      : [...selectedArr, opt];
                    setFieldValue(field.fieldKey, next);
                  }}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-left text-xs sm:text-sm transition-all cursor-pointer ${
                    checked
                      ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-white font-semibold"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checked
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.type === "textarea") {
      const strVal = typeof val === "string" ? val : "";
      return (
        <div key={field.fieldKey} className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
            {field.label} {field.required ? "*" : ""}
          </label>
          {field.fieldKey === "careerProblemDescription" && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-slate-500">
                Quick-fill (tap any option to auto-fill, or type your own):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROBLEM_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => setFieldValue(field.fieldKey, starter)}
                    className="text-left px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                  >
                    + {starter}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Textarea
            rows={3}
            value={strVal}
            onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
            placeholder={field.placeholder || ""}
          />
        </div>
      );
    }

    const inputType =
      field.type === "email"
        ? "email"
        : field.type === "phone"
        ? "tel"
        : field.type === "url"
        ? "url"
        : "text";

    return (
      <div key={field.fieldKey} className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
          {field.label} {field.required ? "*" : ""}
        </label>
        <Input
          type={inputType}
          value={typeof val === "string" ? val : ""}
          onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
          placeholder={field.placeholder || ""}
        />
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm overflow-hidden">
      {/* Header & Progress */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-5 sm:px-8 py-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              Step {stepIdx + 1} of {totalStepCount} · ₹299 One-Time Fee
            </p>
            <h3 className="font-heading text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              {currentStep ? currentStep.title : "Review, Consent & Pay ₹299"}
            </h3>
            {currentStep?.subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {currentStep.subtitle}
              </p>
            )}
          </div>
          {draftMeta && (
            <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Draft: {draftMeta.registrationReference}
            </span>
          )}
        </div>

        {/* Dynamic Progress Pills */}
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${totalStepCount}, minmax(0, 1fr))` }}
        >
          {activeSteps.map((s, idx) => {
            const active = idx === stepIdx;
            const done = idx < stepIdx;
            return (
              <button
                key={s.stepId}
                type="button"
                disabled={idx > stepIdx}
                onClick={() => {
                  if (idx < stepIdx) {
                    setStepError(null);
                    setStepIdx(idx);
                  }
                }}
                className="text-left space-y-1.5 focus:outline-none disabled:cursor-default"
              >
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    active
                      ? "bg-blue-600"
                      : done
                      ? "bg-emerald-500"
                      : "bg-slate-200 dark:bg-slate-800"
                  }`}
                />
                <span
                  className={`hidden md:block text-[11px] font-semibold truncate ${
                    active
                      ? "text-blue-600"
                      : done
                      ? "text-slate-700 dark:text-slate-300"
                      : "text-slate-400"
                  }`}
                >
                  {idx + 1}. {s.title}
                </span>
              </button>
            );
          })}
          <div className="text-left space-y-1.5">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                stepIdx === reviewStepIndex ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-800"
              }`}
            />
            <span
              className={`hidden md:block text-[11px] font-semibold truncate ${
                stepIdx === reviewStepIndex ? "text-blue-600" : "text-slate-400"
              }`}
            >
              {totalStepCount}. Pay ₹299
            </span>
          </div>
        </div>
      </div>

      {/* Form Body */}
      <div className="p-5 sm:p-8 space-y-6">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="ca-website-hp">Website</label>
          <input
            id="ca-website-hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {stepError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-3.5 flex items-start gap-2.5 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{stepError}</span>
          </div>
        )}

        {paymentFeedback && (
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              paymentFeedback.type === "pending"
                ? "border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 text-amber-800 dark:text-amber-300"
                : "border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 text-rose-800 dark:text-rose-300"
            }`}
          >
            <div className="flex items-start gap-2.5 text-sm font-medium">
              {paymentFeedback.type === "pending" ? (
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{paymentFeedback.message}</span>
            </div>
            {paymentFeedback.type === "pending" && draftMeta && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCheckPendingStatus}
                disabled={checkingStatus}
              >
                {checkingStatus ? (
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 mr-2" />
                )}
                Check Verification Status
              </Button>
            )}
          </div>
        )}

        {currentStep ? (
          <div className="space-y-5">{currentStep.fields.map(renderField)}</div>
        ) : (
          /* FINAL REVIEW & CONSENT STEP */
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
              {activeSteps.map((s, idx) => (
                <div
                  key={s.stepId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">{s.title}</span>
                    <button
                      type="button"
                      onClick={() => setStepIdx(idx)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                  </div>
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {s.fields.map((f) => {
                      if (f.type === "file_upload") {
                        return (
                          <p key={f.fieldKey} className="truncate">
                            <strong>{f.label.split("(")[0].trim()}:</strong>{" "}
                            {resumeFile?.name || draftMeta?.resumeName || "Attached"}
                          </p>
                        );
                      }
                      const raw = getResolvedFieldValue(f);
                      const display = Array.isArray(raw) ? raw.join(", ") : String(raw || "");
                      if (!display) return null;
                      return (
                        <p key={f.fieldKey} className="line-clamp-2">
                          <span className="text-slate-500">{f.label}:</span> {display}
                        </p>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1">
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" /> How Your Information Will Be Used
              </p>
              <p>
                Your details and resume are reviewed privately by authorized Softverra staff solely
                to assess your career profile and contact you for guidance. We do not guarantee job
                placement or sell your data.
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Required Consent & Acknowledgements *
              </p>

              {(
                [
                  {
                    key: "privacyPolicyAccepted",
                    label: (
                      <>
                        I agree to the{" "}
                        <Link href="/privacy-policy" target="_blank" className="text-blue-600 underline">
                          Privacy Policy
                        </Link>
                        .
                      </>
                    ),
                  },
                  {
                    key: "termsAccepted",
                    label: (
                      <>
                        I agree to the{" "}
                        <Link href="/terms" target="_blank" className="text-blue-600 underline">
                          Terms & Conditions
                        </Link>
                        .
                      </>
                    ),
                  },
                  {
                    key: "programTermsAccepted",
                    label:
                      "I understand this program provides career assessment & guidance and does NOT guarantee job placement or interview selection.",
                  },
                  {
                    key: "refundPolicyAccepted",
                    label: (
                      <>
                        I accept the{" "}
                        <Link href="/refund-policy" target="_blank" className="text-blue-600 underline">
                          Fee and Refund Policy
                        </Link>{" "}
                        for the ₹299 one-time fee.
                      </>
                    ),
                  },
                  {
                    key: "contactConsentAccepted",
                    label:
                      "I consent to Softverra contacting me via Email, Phone, or WhatsApp regarding this registration.",
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={consents[item.key]}
                    onChange={(e) =>
                      setConsents((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  One-Time Registration & Guidance Fee
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white">₹299</span>
                  <span className="text-xs text-slate-500">INR · Secured by Razorpay</span>
                </div>
                {publicConfig && !publicConfig.razorpayConfigured && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                    Razorpay credentials are not yet configured on the server.
                  </p>
                )}
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleProceedToPayment}
                disabled={isProcessingPayment}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-7 cursor-pointer"
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : paymentFeedback ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Retry Payment
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4 mr-2" />
                    Get Career Assistance
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          {stepIdx > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStepError(null);
                setStepIdx((s) => Math.max(0, s - 1));
              }}
              disabled={isProcessingPayment}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
            </Button>
          ) : (
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Most fields are 1-tap options · Takes ~2 minutes</span>
            </div>
          )}

          {stepIdx < reviewStepIndex && (
            <Button type="button" onClick={handleNext} className="cursor-pointer">
              Continue <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
