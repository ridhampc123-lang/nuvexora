"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Plus,
  Save,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import { usePermissions } from "@/providers/access-provider";
import {
  useAddCareerAssistanceNoteMutation,
  useAddCareerAssistanceResourceMutation,
  useAddCareerAssistanceSessionMutation,
  useAssignCareerAssistanceMutation,
  useCareerAssistanceProfileQuery,
  useContactCareerAssistanceMutation,
  useUpdateCareerAssistanceGuidanceMutation,
  useUpdateCareerAssistanceStatusMutation,
  useUpdateUnpaidLeadStatusMutation,
} from "@/hooks/use-career-assistance-queries";
import {
  downloadCareerAssistanceResume,
  fetchCareerAssistanceResumeBlob,
  getCareerAssistanceErrorMessage,
} from "@/lib/api/career-assistance-api";
import {
  LEAD_FOLLOW_UP_LABELS,
  UNPAID_LEAD_FOLLOW_UP_OPTIONS,
  VERIFIED_WORKFLOW_STATUSES,
  WORKFLOW_STATUS_LABELS,
  type CareerAssistanceActivityRecord,
  type CareerAssistanceGuidanceRecord,
  type CareerAssistancePaymentRecord,
  type CareerAssistanceRegistrationItem,
  type GuidanceWorkflowStatus,
  type LeadFollowUpStatus,
} from "@/types/career-assistance";
import { PaymentStatusBadge, WorkflowStatusBadge } from "./career-assistance-hub";

export function CareerAssistanceProfileView() {
  const params = useParams();
  const pathname = usePathname();
  const id = String(params.registrationId || "");

  const backHref = pathname.startsWith("/employee/workspace/career_assistance")
    ? "/employee/workspace/career_assistance"
    : "/admin/career-assistance";

  const { hasPermission, hasAnyPermission } = usePermissions();
  const canEdit = hasAnyPermission("career_assistance.edit", "career_assistance.guidance.manage");
  const canAssign = hasPermission("career_assistance.assign");
  const canContact = hasPermission("career_assistance.contact");
  const canManageAssessment = hasAnyPermission(
    "career_assistance.assessment",
    "career_assistance.guidance.manage"
  );
  const canManageGuidance = hasPermission("career_assistance.guidance.manage");
  const canViewPayments = hasPermission("career_assistance.payment.view");

  const profileQuery = useCareerAssistanceProfileQuery(id);
  const assignMut = useAssignCareerAssistanceMutation(id);
  const statusMut = useUpdateCareerAssistanceStatusMutation(id);
  const leadStatusMut = useUpdateUnpaidLeadStatusMutation();
  const noteMut = useAddCareerAssistanceNoteMutation(id);
  const contactMut = useContactCareerAssistanceMutation(id);
  const guidanceMut = useUpdateCareerAssistanceGuidanceMutation(id);
  const resourceMut = useAddCareerAssistanceResourceMutation(id);
  const sessionMut = useAddCareerAssistanceSessionMutation(id);

  const reg: CareerAssistanceRegistrationItem | undefined = profileQuery.data?.registration;
  const payments: CareerAssistancePaymentRecord[] = profileQuery.data?.payments || [];
  const guidance: CareerAssistanceGuidanceRecord | null = profileQuery.data?.guidance || null;
  const activities: CareerAssistanceActivityRecord[] = profileQuery.data?.activities || [];
  const assignableEmployees: Array<{
    _id: string;
    name: string;
    email: string;
    employeeId: string;
    designation: string;
  }> = profileQuery.data?.assignableEmployees || [];

  // Controlled states
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [selectedWorkflowStatus, setSelectedWorkflowStatus] =
    useState<GuidanceWorkflowStatus>("CONTACT_PENDING");
  const [statusNote, setStatusNote] = useState("");
  const [selectedLeadStatus, setSelectedLeadStatus] = useState<LeadFollowUpStatus>("NEW_LEAD");
  const [leadStatusNote, setLeadStatusNote] = useState("");
  const [noteInput, setNoteInput] = useState("");

  // Email / Contact modal state
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [contactChannel, setContactChannel] = useState<"phone" | "whatsapp" | "meeting">("phone");
  const [contactSummary, setContactSummary] = useState("");
  const [contactOutcome, setContactOutcome] = useState("");
  const [contactFollowUp, setContactFollowUp] = useState("");

  // Guidance & Assessment state
  const [candidateProblem, setCandidateProblem] = useState("");
  const [assessmentText, setAssessmentText] = useState("");
  const [weaknessesText, setWeaknessesText] = useState("");
  const [recommendationsText, setRecommendationsText] = useState("");
  const [guidancePlan, setGuidancePlan] = useState("");
  const [guidanceNotes, setGuidanceNotes] = useState("");
  const [progress, setProgress] = useState(0);
  const [completionStatus, setCompletionStatus] = useState<
    "not_started" | "in_progress" | "completed"
  >("not_started");

  // Resource form
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [resCategory, setResCategory] = useState("Roadmap");
  const [resNotes, setResNotes] = useState("");

  // Session form
  const [sessDate, setSessDate] = useState("");
  const [sessMode, setSessMode] = useState<"video_call" | "phone_call" | "whatsapp" | "email_review">(
    "video_call"
  );
  const [sessSummary, setSessSummary] = useState("");
  const [sessOutcome, setSessOutcome] = useState("");
  const [sessNextDate, setSessNextDate] = useState("");

  // Resume preview modal
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (reg) {
      setSelectedEmployeeId(reg.assignedEmployeeId?._id || "");
      if (reg.currentWorkflowStatus !== "AWAITING_PAYMENT") {
        setSelectedWorkflowStatus(reg.currentWorkflowStatus);
      }
      if (reg.leadFollowUpStatus) {
        setSelectedLeadStatus(reg.leadFollowUpStatus);
      }
      setEmailSubject(
        `Softverra Career Assistance Program (${reg.registrationReference}) – Next Steps`
      );
    }
  }, [reg]);

  useEffect(() => {
    if (guidance || reg) {
      setCandidateProblem(guidance?.candidateProblem || reg?.careerProblemDescription || "");
      setAssessmentText(guidance?.assessment || "");
      setWeaknessesText((guidance?.identifiedWeaknesses || []).join("\n"));
      setRecommendationsText((guidance?.recommendations || []).join("\n"));
      setGuidancePlan(guidance?.guidancePlan || "");
      setGuidanceNotes(guidance?.guidanceNotes || "");
      setProgress(guidance?.progress || 0);
      setCompletionStatus(guidance?.completionStatus || "not_started");
    }
  }, [guidance, reg]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const isPaid = reg?.paymentStatus === "PAYMENT_VERIFIED";

  const handleAssign = async () => {
    try {
      await assignMut.mutateAsync({
        id,
        employeeId: selectedEmployeeId || null,
      });
      toast.success(selectedEmployeeId ? "Mentor assigned and notified." : "Mentor unassigned.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to assign employee."));
    }
  };

  const handleStatusUpdate = async (targetStatus = selectedWorkflowStatus) => {
    try {
      await statusMut.mutateAsync({
        id,
        status: targetStatus,
        notes: statusNote.trim(),
      });
      setStatusNote("");
      toast.success(`Workflow status updated to ${WORKFLOW_STATUS_LABELS[targetStatus]}.`);
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to update workflow status."));
    }
  };

  const handleLeadStatusUpdate = async () => {
    try {
      await leadStatusMut.mutateAsync({
        id,
        leadFollowUpStatus: selectedLeadStatus,
        notes: leadStatusNote.trim(),
      });
      setLeadStatusNote("");
      toast.success(`Lead follow-up status updated to ${LEAD_FOLLOW_UP_LABELS[selectedLeadStatus]}.`);
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to update lead follow-up status."));
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    try {
      await noteMut.mutateAsync({ id, note: noteInput.trim() });
      setNoteInput("");
      toast.success("Internal note saved.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to add note."));
    }
  };

  const handleWhatsAppContact = async () => {
    if (!reg) return;
    const rawNum = (reg.whatsapp || reg.phone || "").replace(/\D/g, "");
    const e164 = rawNum.length === 10 ? `91${rawNum}` : rawNum;
    const text = encodeURIComponent(
      `Hello ${reg.fullName}, this is the Softverra Technologies Career Assistance team regarding your registration (${reg.registrationReference}).`
    );
    window.open(`https://wa.me/${e164}?text=${text}`, "_blank", "noopener,noreferrer");

    if (canContact) {
      await contactMut
        .mutateAsync({
          id,
          channel: "whatsapp",
          summary: `Opened WhatsApp outreach to +${e164}.`,
        })
        .catch(() => {});
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSubject.trim() || !emailMessage.trim()) {
      toast.error("Subject and message are required.");
      return;
    }
    try {
      const res = await contactMut.mutateAsync({
        id,
        channel: "email",
        summary: `Sent email: ${emailSubject.trim()}`,
        emailSubject: emailSubject.trim(),
        emailMessage: emailMessage.trim(),
      });
      setShowEmailModal(false);
      setEmailMessage("");
      if (res?.data?.emailSent === false) {
        toast.warning(res?.message || "Contact logged, but SMTP delivery failed.");
      } else {
        toast.success("Email sent to candidate and contact logged.");
      }
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to send email."));
    }
  };

  const handleLogContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactSummary.trim()) return;
    try {
      await contactMut.mutateAsync({
        id,
        channel: contactChannel,
        summary: contactSummary.trim(),
        outcome: contactOutcome.trim(),
        nextFollowUpDate: contactFollowUp || null,
      });
      setContactSummary("");
      setContactOutcome("");
      setContactFollowUp("");
      toast.success("Contact attempt logged.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to log contact."));
    }
  };

  const handleSaveGuidance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await guidanceMut.mutateAsync({
        id,
        candidateProblem,
        assessment: assessmentText,
        identifiedWeaknesses: weaknessesText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        recommendations: recommendationsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        guidancePlan,
        guidanceNotes,
        progress: Number(progress),
        completionStatus,
      });
      toast.success("Assessment and guidance plan saved.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to save guidance."));
    }
  };

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) return;
    try {
      await resourceMut.mutateAsync({
        id,
        title: resTitle.trim(),
        url: resUrl.trim(),
        category: resCategory.trim(),
        notes: resNotes.trim(),
      });
      setResTitle("");
      setResUrl("");
      setResNotes("");
      toast.success("Learning resource added.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to share resource."));
    }
  };

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessDate || !sessSummary.trim() || !sessOutcome.trim()) {
      toast.error("Session date, summary, and outcome are required.");
      return;
    }
    try {
      await sessionMut.mutateAsync({
        id,
        sessionDate: sessDate,
        mode: sessMode,
        summary: sessSummary.trim(),
        outcome: sessOutcome.trim(),
        nextFollowUpDate: sessNextDate || null,
      });
      setSessSummary("");
      setSessOutcome("");
      setSessNextDate("");
      toast.success("Guidance session recorded.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to record session."));
    }
  };

  const handleDownloadResume = async () => {
    if (!reg?.resumeFileReference) return;
    try {
      await downloadCareerAssistanceResume(id, reg.resumeFileReference.originalName);
      toast.success("Downloading candidate resume...");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Failed to download resume."));
    }
  };

  const handlePreviewResume = async () => {
    if (!reg?.resumeFileReference) return;
    setPreviewLoading(true);
    try {
      const { blob } = await fetchCareerAssistanceResumeBlob(id, reg.resumeFileReference.mimeType);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Unable to preview resume inline."));
    } finally {
      setPreviewLoading(false);
    }
  };

  if (profileQuery.isLoading) {
    return (
      <div className="py-20 text-center text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-600" />
        <p className="text-sm font-semibold">Loading candidate profile...</p>
      </div>
    );
  }

  if (profileQuery.error || !reg) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-8 text-center space-y-3">
        <p className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {getCareerAssistanceErrorMessage(
            profileQuery.error,
            "Candidate profile not found or you do not have access."
          )}
        </p>
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Career Assistance
        </Link>
      </div>
    );
  }

  const allSkillsGroups = [
    { label: "Technical Skills", items: reg.technicalSkills || [] },
    { label: "Programming Languages", items: reg.programmingLanguages || [] },
    { label: "Frameworks & Tech", items: reg.frameworksTechnologies || [] },
    { label: "Non-Technical Skills", items: reg.nonTechnicalSkills || [] },
    { label: "Relevant Tools", items: reg.relevantTools || [] },
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Career Assistance Management
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {reg.fullName}
            </h1>
            <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-blue-600">
              {reg.registrationReference}
            </span>
            <PaymentStatusBadge status={reg.paymentStatus} />
            <WorkflowStatusBadge status={reg.currentWorkflowStatus} />
          </div>
          <p className="text-xs text-slate-500">
            Desired Role: <strong>{reg.desiredRole}</strong> · {reg.careerStatus} · Registered{" "}
            {new Date(reg.createdAt).toLocaleString("en-IN")}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {reg.resumeFileReference && (
            <button
              type="button"
              onClick={handleDownloadResume}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              Download Resume
            </button>
          )}
          <button
            type="button"
            onClick={handleWhatsAppContact}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </button>
          {canContact && (
            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              Send Email
            </button>
          )}
          {canEdit && isPaid && reg.currentWorkflowStatus !== "GUIDANCE_COMPLETED" && (
            <button
              type="button"
              onClick={() => handleStatusUpdate("GUIDANCE_COMPLETED")}
              disabled={statusMut.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mark Completed
            </button>
          )}
        </div>
      </div>

      {!isPaid && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200 font-medium space-y-1">
          <div className="font-bold">
            Unpaid / Partial Lead — Reached Step {reg.lastCompletedStep || 1}: {reg.lastStepTitle || "Basic Details"}
          </div>
          <div>
            This candidate has not completed the ₹299 payment ({reg.paymentStatus}). You can contact
            them via WhatsApp, Call, or Email to explain the program and update their{" "}
            <strong>Unpaid Lead Follow-Up Status</strong> on the right. Paid guidance workflow unlocks
            automatically once payment is verified.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* LEFT 2 COLUMNS: Candidate Profile A-G + J-K */}
        <div className="xl:col-span-2 space-y-6">
          {/* A. Personal Information & B. Education & C. Career */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                A. Personal Information
              </h2>
              <div className="space-y-1.5">
                <p><span className="text-slate-500">Full Name:</span> <strong>{reg.fullName}</strong></p>
                <p><span className="text-slate-500">Email:</span> <strong>{reg.email}</strong></p>
                <p><span className="text-slate-500">Phone:</span> <strong>{reg.phone}</strong></p>
                <p><span className="text-slate-500">WhatsApp:</span> <strong>{reg.whatsapp || "—"}</strong></p>
                <p><span className="text-slate-500">Location:</span> <strong>{reg.city}, {reg.state}</strong></p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                B. Education & C. Career Information
              </h2>
              <div className="space-y-1.5">
                <p><span className="text-slate-500">Qualification:</span> <strong>{reg.education?.highestQualification || reg.qualification}</strong></p>
                <p><span className="text-slate-500">College/Univ:</span> <strong>{reg.education?.collegeUniversity || "—"}</strong></p>
                <p><span className="text-slate-500">Passing Year:</span> <strong>{reg.education?.passingYear || reg.passingYear || "—"}</strong></p>
                <p><span className="text-slate-500">Edu Status:</span> <strong>{reg.education?.currentEducationStatus || "—"}</strong></p>
                <p><span className="text-slate-500">Certifications:</span> <strong>{reg.education?.additionalCertifications || "—"}</strong></p>
                <p><span className="text-slate-500">Career Status:</span> <strong>{reg.careerStatus}</strong></p>
                <p><span className="text-slate-500">Desired Role:</span> <strong>{reg.desiredRole}</strong></p>
                <p><span className="text-slate-500">Industry / Exp:</span> <strong>{reg.preferredIndustry || "—"} · {reg.experience || "—"}</strong></p>
                <p><span className="text-slate-500">Employment:</span> <strong>{reg.currentEmploymentStatus || "—"}</strong></p>
              </div>
            </div>
          </div>

          {/* D. Skills (only rendered if legacy/optional skills exist) */}
          {allSkillsGroups.some((g) => g.items.length > 0) && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                D. Skills
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {allSkillsGroups
                  .filter((g) => g.items.length > 0)
                  .map((g) => (
                    <div key={g.label} className="space-y-1.5">
                      <p className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">
                        {g.label}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {g.items.map((skill) => (
                          <span
                            key={skill}
                            className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* E. Challenges & F. Problem Description */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
              E. Career Challenges & F. Problem Description
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(reg.careerChallenges || []).map((ch) => (
                <span
                  key={ch}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                >
                  {ch}
                </span>
              ))}
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-500 uppercase text-[10px]">
                Candidate&apos;s Detailed Problem Description
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950/50 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                {reg.careerProblemDescription}
              </p>
            </div>
            {reg.expectedGuidance && (
              <div className="space-y-1">
                <p className="font-bold text-slate-500 uppercase text-[10px]">
                  Expected Guidance from Softverra
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {reg.expectedGuidance}
                </p>
              </div>
            )}
            {reg.dynamicAnswers && Object.keys(reg.dynamicAnswers).length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="font-bold text-slate-500 uppercase text-[10px]">
                  Additional Custom Step Responses
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(reg.dynamicAnswers).map(([label, ans]) => (
                    <div
                      key={label}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800"
                    >
                      <span className="text-slate-500 block text-[11px]">{label}</span>
                      <strong className="text-slate-900 dark:text-white">
                        {Array.isArray(ans) ? ans.join(", ") : String(ans || "—")}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* G. Resume and Documents */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
              G. Resume and Documents
            </h2>
            {reg.resumeFileReference ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {reg.resumeFileReference.originalName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {(reg.resumeFileReference.sizeBytes / 1024).toFixed(1)} KB · Private Authorized Storage
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {reg.resumeFileReference.mimeType?.includes("pdf") && (
                    <button
                      type="button"
                      onClick={handlePreviewResume}
                      disabled={previewLoading}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold cursor-pointer"
                    >
                      {previewLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-slate-400">No resume uploaded.</p>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              {reg.linkedinUrl && (
                <a
                  href={reg.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                >
                  LinkedIn <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {reg.githubUrl && (
                <a
                  href={reg.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                >
                  GitHub <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {reg.portfolioUrl && (
                <a
                  href={reg.portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                >
                  Portfolio <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* J. Assessment & K. Guidance Plan */}
          <form
            onSubmit={handleSaveGuidance}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                J. Assessment & K. Guidance Plan
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                Progress: {progress}% ({completionStatus})
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-600 dark:text-slate-300">
                Assessment Findings
              </label>
              <textarea
                rows={3}
                disabled={!canManageAssessment || !isPaid}
                value={assessmentText}
                onChange={(e) => setAssessmentText(e.target.value)}
                placeholder="Summarize resume audit, interview gaps, and technical readiness findings..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-600 dark:text-slate-300">
                  Identified Weaknesses (one per line)
                </label>
                <textarea
                  rows={4}
                  disabled={!canManageAssessment || !isPaid}
                  value={weaknessesText}
                  onChange={(e) => setWeaknessesText(e.target.value)}
                  placeholder="e.g. Lack of quantified project impact&#10;Weak DSA fundamentals"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-600 dark:text-slate-300">
                  Recommended Improvements (one per line)
                </label>
                <textarea
                  rows={4}
                  disabled={!canManageGuidance || !isPaid}
                  value={recommendationsText}
                  onChange={(e) => setRecommendationsText(e.target.value)}
                  placeholder="e.g. Rewrite 2 top projects with metrics&#10;Practice 30 core JS interview Qs"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-slate-600 dark:text-slate-300">
                Personalized Guidance Plan & Notes
              </label>
              <textarea
                rows={3}
                disabled={!canManageGuidance || !isPaid}
                value={guidancePlan}
                onChange={(e) => setGuidancePlan(e.target.value)}
                placeholder="Step-by-step improvement roadmap and mentor guidance notes..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="font-bold text-slate-600 dark:text-slate-300">
                  Completion Status
                </label>
                <select
                  disabled={!canManageGuidance || !isPaid}
                  value={completionStatus}
                  onChange={(e) => setCompletionStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-600 dark:text-slate-300">
                  Progress ({progress}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  disabled={!canManageGuidance || !isPaid}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            </div>

            {(canManageAssessment || canManageGuidance) && isPaid && (
              <button
                type="submit"
                disabled={guidanceMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
              >
                {guidanceMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Assessment & Guidance Plan
              </button>
            )}
          </form>

          {/* Resources Shared & Sessions Recorded */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" /> Learning Resources Shared
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {(guidance?.resourcesShared || []).length === 0 ? (
                  <p className="text-slate-400">No resources shared yet.</p>
                ) : (
                  guidance?.resourcesShared.map((res) => (
                    <div
                      key={res._id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="font-bold text-slate-900 dark:text-white">{res.title}</div>
                      {res.url && (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 underline text-[11px] break-all"
                        >
                          {res.url}
                        </a>
                      )}
                      {res.notes && <p className="text-slate-500 mt-1">{res.notes}</p>}
                    </div>
                  ))
                )}
              </div>
              {canManageGuidance && isPaid && (
                <form onSubmit={handleAddResource} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="Resource title *"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="https://... (optional)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    value={resNotes}
                    onChange={(e) => setResNotes(e.target.value)}
                    placeholder="Notes (optional)"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={resourceMut.isPending}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Share Resource
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" /> Guidance Session History
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {(guidance?.sessionHistory || []).length === 0 ? (
                  <p className="text-slate-400">No guidance sessions recorded yet.</p>
                ) : (
                  guidance?.sessionHistory.map((sess) => (
                    <div
                      key={sess._id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{new Date(sess.sessionDate).toLocaleDateString("en-IN")}</span>
                        <span className="uppercase text-[10px] text-blue-600">{sess.mode}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{sess.summary}</p>
                      <p className="text-slate-500">Outcome: {sess.outcome}</p>
                      {sess.nextFollowUpDate && (
                        <p className="text-[11px] text-emerald-600">
                          Next follow-up: {new Date(sess.nextFollowUpDate).toLocaleDateString("en-IN")}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
              {canManageGuidance && isPaid && (
                <form onSubmit={handleAddSession} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={sessDate}
                      onChange={(e) => setSessDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      required
                    />
                    <select
                      value={sessMode}
                      onChange={(e) => setSessMode(e.target.value as any)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="video_call">Video Call</option>
                      <option value="phone_call">Phone Call</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email_review">Email Review</option>
                    </select>
                  </div>
                  <input
                    value={sessSummary}
                    onChange={(e) => setSessSummary(e.target.value)}
                    placeholder="Session summary *"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    value={sessOutcome}
                    onChange={(e) => setSessOutcome(e.target.value)}
                    placeholder="Session outcome *"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="date"
                    value={sessNextDate}
                    onChange={(e) => setSessNextDate(e.target.value)}
                    title="Next Follow-Up Date"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={sessionMut.isPending}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Record Session
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: H. Payment, L. Assignment, Status, I. Contact, M. Internal Notes, N. Activity */}
        <div className="space-y-6">
          {/* H. Payment Information */}
          {canViewPayments && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <CreditCard className="w-4 h-4 text-blue-600" /> H. Payment Information
              </h2>
              {payments.length === 0 ? (
                <p className="text-slate-400">No Razorpay payment orders created yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {payments.map((p) => (
                    <div
                      key={p._id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">₹{p.amountInr} {p.currency}</span>
                        <PaymentStatusBadge status={p.paymentStatus} />
                      </div>
                      <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        Order: {p.razorpayOrderId}
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        Payment: {p.razorpayPaymentId || "—"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Method: {p.paymentMethod || "—"} · Verified: {p.signatureVerified ? "Yes" : "No"}
                      </p>
                      {p.capturedAt && (
                        <p className="text-[11px] text-slate-500">
                          Captured: {new Date(p.capturedAt).toLocaleString("en-IN")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* UNPAID / PARTIAL LEAD FOLLOW-UP PANEL */}
          {!isPaid && (canContact || canEdit) && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-amber-200/80 dark:border-amber-800/60 pb-2">
                <h2 className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
                  Unpaid Lead Follow-Up Status
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px]">
                  {LEAD_FOLLOW_UP_LABELS[reg.leadFollowUpStatus || "NEW_LEAD"]}
                </span>
              </div>
              <p className="text-[11px] text-amber-900 dark:text-amber-300">
                Contact the candidate, explain how the program works, and update their follow-up status:
              </p>
              <select
                value={selectedLeadStatus}
                onChange={(e) => setSelectedLeadStatus(e.target.value as LeadFollowUpStatus)}
                className="w-full px-2.5 py-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950 font-semibold"
              >
                {UNPAID_LEAD_FOLLOW_UP_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {LEAD_FOLLOW_UP_LABELS[st]}
                  </option>
                ))}
              </select>
              <input
                value={leadStatusNote}
                onChange={(e) => setLeadStatusNote(e.target.value)}
                placeholder="Optional follow-up note (e.g. Call back tomorrow 5 PM)"
                className="w-full px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={handleLeadStatusUpdate}
                disabled={leadStatusMut.isPending}
                className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
              >
                {leadStatusMut.isPending ? "Saving..." : "Update Lead Follow-Up Status"}
              </button>
            </div>
          )}

          {/* L. Assigned Employee & Workflow Status */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <UserCheck className="w-4 h-4 text-blue-600" /> L. Assignment & Workflow
            </h2>

            {canAssign ? (
              <div className="space-y-2">
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Assign Employee / Mentor
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                    disabled={!isPaid}
                    className="flex-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="">Unassigned</option>
                    {assignableEmployees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.designation})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAssign}
                    disabled={!isPaid || assignMut.isPending}
                    className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Assign
                  </button>
                </div>
              </div>
            ) : (
              <p>
                <span className="text-slate-500">Assigned Mentor:</span>{" "}
                <strong>{reg.assignedEmployeeId?.name || "Unassigned"}</strong>
              </p>
            )}

            {canEdit && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="font-bold text-slate-500 uppercase text-[10px]">
                  Update Guidance Status
                </label>
                <select
                  value={selectedWorkflowStatus}
                  onChange={(e) => setSelectedWorkflowStatus(e.target.value as GuidanceWorkflowStatus)}
                  disabled={!isPaid}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {VERIFIED_WORKFLOW_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {WORKFLOW_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional status change note..."
                  disabled={!isPaid}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => handleStatusUpdate(selectedWorkflowStatus)}
                  disabled={!isPaid || statusMut.isPending}
                  className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold disabled:opacity-40 cursor-pointer"
                >
                  Update Status
                </button>
              </div>
            )}
          </div>

          {/* I. Contact History */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <Phone className="w-4 h-4 text-blue-600" /> I. Contact History
            </h2>

            {canContact && (
              <form onSubmit={handleLogContact} className="space-y-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={contactChannel}
                    onChange={(e) => setContactChannel(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="phone">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="meeting">Meeting</option>
                  </select>
                  <input
                    type="date"
                    value={contactFollowUp}
                    onChange={(e) => setContactFollowUp(e.target.value)}
                    title="Next follow-up"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <input
                  value={contactSummary}
                  onChange={(e) => setContactSummary(e.target.value)}
                  placeholder="Contact attempt summary *"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  value={contactOutcome}
                  onChange={(e) => setContactOutcome(e.target.value)}
                  placeholder="Outcome (e.g. Call scheduled)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={contactMut.isPending}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-bold cursor-pointer"
                >
                  Log Contact Attempt
                </button>
              </form>
            )}

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {(reg.contactHistory || []).length === 0 ? (
                <p className="text-slate-400">No contact attempts logged yet.</p>
              ) : (
                reg.contactHistory.map((c) => (
                  <div
                    key={c._id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800"
                  >
                    <div className="flex justify-between font-bold">
                      <span className="uppercase text-blue-600">{c.channel}</span>
                      <span className="text-slate-400">
                        {new Date(c.contactedAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-0.5">{c.summary}</p>
                    {c.outcome && <p className="text-slate-500">Outcome: {c.outcome}</p>}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* M. Internal Notes */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <Lock className="w-4 h-4 text-amber-600" /> M. Internal Notes (Private)
            </h2>
            {canEdit && (
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add private staff note (never shown to candidate)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={noteMut.isPending}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" /> Add Note
                </button>
              </form>
            )}
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(reg.internalNotes || []).length === 0 ? (
                <p className="text-slate-400">No internal notes yet.</p>
              ) : (
                reg.internalNotes.map((n) => (
                  <div
                    key={n._id}
                    className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/50"
                  >
                    <div className="flex justify-between text-[10px] font-bold text-slate-500">
                      <span>{n.authorName}</span>
                      <span>{new Date(n.createdAt).toLocaleDateString("en-IN")}</span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 mt-1">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* N. Activity History */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <History className="w-4 h-4 text-blue-600" /> N. Activity History
            </h2>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {activities.map((act) => (
                <div
                  key={act._id}
                  className="border-l-2 border-blue-500 pl-3 py-0.5 space-y-0.5"
                >
                  <div className="font-bold text-slate-900 dark:text-white">{act.action}</div>
                  {act.notes && <p className="text-slate-600 dark:text-slate-400">{act.notes}</p>}
                  <div className="text-[10px] text-slate-400">
                    {act.performedBy?.name} · {new Date(act.timestamp).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Send Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSendEmail}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Send Email to {reg.fullName} ({reg.email})
              </h3>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <label className="font-bold">Subject *</label>
              <input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                required
              />
            </div>
            <div className="space-y-1.5 text-xs">
              <label className="font-bold">Message *</label>
              <textarea
                rows={6}
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
                placeholder="Write your guidance follow-up or schedule details..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={contactMut.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                {contactMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Send Email
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inline PDF Resume Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl h-[85vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold">{reg.resumeFileReference?.originalName}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(null);
                }}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe src={previewUrl} className="flex-1 w-full bg-white" title="Resume Preview" />
          </div>
        </div>
      )}
    </div>
  );
}
