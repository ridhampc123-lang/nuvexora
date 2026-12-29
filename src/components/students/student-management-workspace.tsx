"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentAdminApi } from "@/lib/api/student-api";
import { useAuth } from "@/providers/auth-provider";
import {
  Users,
  GraduationCap,
  CheckSquare,
  Clock,
  Video,
  BookOpen,
  Megaphone,
  LifeBuoy,
  Settings,
  History,
  Plus,
  Search,
  Mail,
  ShieldAlert,
  KeyRound,
  CheckCircle2,
  Loader2,
  Download,
  Upload,
  Send,
  Trash2,
  IndianRupee,
} from "lucide-react";
import { toast } from "sonner";
import {
  StudentFeeEditorModal,
  StudentFeeAuditModal,
} from "@/components/students/student-fee-modals";

type TabKey =
  | "overview"
  | "students"
  | "courses"
  | "tasks"
  | "attendance"
  | "meetings"
  | "resources"
  | "announcements"
  | "support"
  | "settings";

export function StudentManagementWorkspace({ mode }: { mode: "admin" | "mentor" }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const apiPrefix = mode === "admin" ? "/admin/students" : "/mentor";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN" || isSuperAdmin;

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Modals / Forms
  const [showCreateStudent, setShowCreateStudent] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showFeeEditorModal, setShowFeeEditorModal] = useState(false);
  const [showFeeAuditModal, setShowFeeAuditModal] = useState(false);
  const [newStudent, setNewStudent] = useState({
    name: "",
    email: "",
    phone: "",
    collegeName: "",
    fieldOfStudy: "",
    semester: "6th Semester",
    mode: "online" as "online" | "offline",
    timeSlot: "",
    skillsText: "",
    courseId: "",
    batchId: "",
    mentorId: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    completionDate: "",
    feeNotes: "",
    feePhases: [] as Array<{ title: string; amountInr: string; dueDate: string }>,
  });
  const [bulkText, setBulkText] = useState("");
  const [bulkBatchId, setBulkBatchId] = useState("");
  const [bulkCourseId, setBulkCourseId] = useState("");

  // Course & Batch forms
  const [courseForm, setCourseForm] = useState({ code: "", title: "", description: "", durationWeeks: "12" });
  const [batchForm, setBatchForm] = useState({
    code: "",
    name: "",
    courseId: "",
    mentorId: "",
    startDate: new Date().toISOString().slice(0, 10),
  });

  // Task form
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    instructions: "",
    batchId: "",
    assignToWholeBatch: true,
    deadline: "",
    priority: "medium",
    maxMarks: "100",
    evaluationCriteria: "",
  });
  const [taskFiles, setTaskFiles] = useState<FileList | null>(null);

  // Evaluation form
  const [evalForm, setEvalForm] = useState({
    action: "Approved",
    marks: "",
    remarks: "",
    improvementSuggestions: "",
  });

  // Attendance marking state
  const [attBatchId, setAttBatchId] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attTitle, setAttTitle] = useState("Regular Session");
  const [attMap, setAttMap] = useState<Record<string, "Present" | "Absent" | "Late" | "Excused">>({});

  // Meeting form
  const [meetingForm, setMeetingForm] = useState({
    title: "",
    platform: "Google Meet",
    meetingUrl: "",
    startTime: "",
    endTime: "",
    batchId: "",
    agenda: "",
    description: "",
  });

  // Resource form
  const [resForm, setResForm] = useState({
    title: "",
    description: "",
    type: "pdf",
    courseId: "",
    batchId: "",
    externalUrl: "",
    accessScope: "batch",
  });
  const [resFile, setResFile] = useState<File | null>(null);

  // Announcement form
  const [annForm, setAnnForm] = useState({
    title: "",
    content: "",
    priority: "normal",
    targetScope: "all_active",
    batchId: "",
    sendEmail: false,
  });

  // Support reply
  const [ticketReply, setTicketReply] = useState("");
  const [ticketStatus, setTicketStatus] = useState("Waiting for Student");

  // Queries
  const { data: dashboard, isLoading: dashLoading } = useQuery({
    queryKey: ["student-admin-dashboard", apiPrefix],
    queryFn: () => studentAdminApi.getDashboard(apiPrefix),
  });

  const { data: studentsData } = useQuery({
    queryKey: ["student-admin-list", apiPrefix, search, statusFilter, batchFilter],
    queryFn: () =>
      studentAdminApi.listStudents(
        { search, status: statusFilter, batchId: batchFilter },
        apiPrefix
      ),
  });

  const { data: courses = [] } = useQuery({
    queryKey: ["student-admin-courses", apiPrefix],
    queryFn: () => studentAdminApi.getCourses(apiPrefix),
  });

  const { data: batches = [] } = useQuery({
    queryKey: ["student-admin-batches", apiPrefix],
    queryFn: () => studentAdminApi.getBatches(apiPrefix),
  });

  const { data: mentors = [] } = useQuery({
    queryKey: ["student-admin-mentors", apiPrefix],
    queryFn: () => studentAdminApi.getMentors(apiPrefix),
  });

  const { data: studentDetail } = useQuery({
    queryKey: ["student-admin-detail", selectedStudentId, apiPrefix],
    queryFn: () => studentAdminApi.getStudentDetail(selectedStudentId!, apiPrefix),
    enabled: !!selectedStudentId,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["student-admin-tasks", apiPrefix],
    queryFn: () => studentAdminApi.listTasks({}, apiPrefix),
    enabled: activeTab === "tasks",
  });

  const { data: assignmentDetail } = useQuery({
    queryKey: ["student-admin-assignment", selectedAssignmentId, apiPrefix],
    queryFn: () => studentAdminApi.getAssignmentSubmissions(selectedAssignmentId!, apiPrefix),
    enabled: !!selectedAssignmentId,
  });

  const { data: attendanceRecords = [] } = useQuery({
    queryKey: ["student-admin-attendance", apiPrefix, attBatchId],
    queryFn: () =>
      studentAdminApi.listAttendance(attBatchId ? { batchId: attBatchId } : {}, apiPrefix),
    enabled: activeTab === "attendance",
  });

  const { data: correctionRequests = [] } = useQuery({
    queryKey: ["student-admin-corrections", apiPrefix],
    queryFn: () => studentAdminApi.listCorrectionRequests(apiPrefix),
    enabled: activeTab === "attendance",
  });

  const { data: meetings = [] } = useQuery({
    queryKey: ["student-admin-meetings", apiPrefix],
    queryFn: () => studentAdminApi.listMeetings(apiPrefix),
    enabled: activeTab === "meetings",
  });

  const { data: resources = [] } = useQuery({
    queryKey: ["student-admin-resources", apiPrefix],
    queryFn: () => studentAdminApi.listResources(apiPrefix),
    enabled: activeTab === "resources",
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ["student-admin-announcements", apiPrefix],
    queryFn: () => studentAdminApi.listAnnouncements(apiPrefix),
    enabled: activeTab === "announcements",
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ["student-admin-tickets", apiPrefix],
    queryFn: () => studentAdminApi.listTickets(apiPrefix),
    enabled: activeTab === "support",
  });

  const { data: ticketDetail } = useQuery({
    queryKey: ["student-admin-ticket-detail", selectedTicketId, apiPrefix],
    queryFn: () => studentAdminApi.getTicketDetail(selectedTicketId!, apiPrefix),
    enabled: !!selectedTicketId,
  });

  const { data: portalSettings } = useQuery({
    queryKey: ["student-portal-settings"],
    queryFn: studentAdminApi.getSettings,
    enabled: isSuperAdmin && activeTab === "settings",
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ["student-portal-audit-logs"],
    queryFn: studentAdminApi.getAuditLogs,
    enabled: isSuperAdmin && activeTab === "settings",
  });

  // Mutations
  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["student-admin-dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["student-admin-list"] });
  };

  const createStudentMutation = useMutation({
    mutationFn: (payload: any) => studentAdminApi.createStudent(payload, apiPrefix),
    onSuccess: () => {
      toast.success("Student created and invitation email sent!");
      setShowCreateStudent(false);
      setNewStudent({
        name: "",
        email: "",
        phone: "",
        collegeName: "",
        fieldOfStudy: "",
        semester: "6th Semester",
        mode: "online",
        timeSlot: "",
        skillsText: "",
        courseId: "",
        batchId: "",
        mentorId: "",
        joiningDate: new Date().toISOString().slice(0, 10),
        completionDate: "",
        feeNotes: "",
        feePhases: [],
      });
      invalidateAll();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create student"),
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (payload: any) => studentAdminApi.bulkCreateStudents(payload, apiPrefix),
    onSuccess: (res) => {
      toast.success(`Imported ${res.createdCount} students (${res.failedCount} skipped)`);
      setShowBulkModal(false);
      setBulkText("");
      invalidateAll();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Bulk import failed"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status, suspensionReason }: any) =>
      studentAdminApi.updateStudentStatus(id, { status, suspensionReason }, apiPrefix),
    onSuccess: () => {
      toast.success("Student status updated");
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ["student-admin-detail", selectedStudentId] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to update status"),
  });

  const resendInviteMutation = useMutation({
    mutationFn: (id: string) => studentAdminApi.resendInvitation(id, apiPrefix),
    onSuccess: () => toast.success("Invitation email resent"),
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to resend"),
  });

  const resetAccessMutation = useMutation({
    mutationFn: (id: string) => studentAdminApi.resetAccess(id, apiPrefix),
    onSuccess: () => toast.success("Sessions revoked & password reset link sent"),
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to reset access"),
  });

  const createCourseMutation = useMutation({
    mutationFn: (p: any) => studentAdminApi.createCourse(p, apiPrefix),
    onSuccess: () => {
      toast.success("Course created");
      setCourseForm({ code: "", title: "", description: "", durationWeeks: "12" });
      queryClient.invalidateQueries({ queryKey: ["student-admin-courses"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create course"),
  });

  const createBatchMutation = useMutation({
    mutationFn: (p: any) => studentAdminApi.createBatch(p, apiPrefix),
    onSuccess: () => {
      toast.success("Batch created");
      setBatchForm({
        code: "",
        name: "",
        courseId: "",
        mentorId: "",
        startDate: new Date().toISOString().slice(0, 10),
      });
      queryClient.invalidateQueries({ queryKey: ["student-admin-batches"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create batch"),
  });

  const createTaskMutation = useMutation({
    mutationFn: (fd: FormData) => studentAdminApi.createTask(fd, apiPrefix),
    onSuccess: () => {
      toast.success("Task created & assigned");
      setTaskForm({
        title: "",
        description: "",
        instructions: "",
        batchId: "",
        assignToWholeBatch: true,
        deadline: "",
        priority: "medium",
        maxMarks: "100",
        evaluationCriteria: "",
      });
      setTaskFiles(null);
      queryClient.invalidateQueries({ queryKey: ["student-admin-tasks"] });
      invalidateAll();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create task"),
  });

  const evaluateMutation = useMutation({
    mutationFn: ({ id, payload }: any) => studentAdminApi.evaluateAssignment(id, payload, apiPrefix),
    onSuccess: () => {
      toast.success("Evaluation saved & student notified");
      setEvalForm({ action: "Approved", marks: "", remarks: "", improvementSuggestions: "" });
      queryClient.invalidateQueries({ queryKey: ["student-admin-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["student-admin-assignment", selectedAssignmentId] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Evaluation failed"),
  });

  const markAttendanceMutation = useMutation({
    mutationFn: (payload: any) => studentAdminApi.markAttendance(payload, apiPrefix),
    onSuccess: () => {
      toast.success("Attendance saved");
      queryClient.invalidateQueries({ queryKey: ["student-admin-attendance"] });
      invalidateAll();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to mark attendance"),
  });

  const reviewCorrectionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" }) =>
      studentAdminApi.reviewCorrectionRequest(id, { status }, apiPrefix),
    onSuccess: () => {
      toast.success("Correction request updated");
      queryClient.invalidateQueries({ queryKey: ["student-admin-corrections"] });
      queryClient.invalidateQueries({ queryKey: ["student-admin-attendance"] });
    },
  });

  const createMeetingMutation = useMutation({
    mutationFn: (p: any) => studentAdminApi.createMeeting(p, apiPrefix),
    onSuccess: () => {
      toast.success("Meeting scheduled");
      setMeetingForm({
        title: "",
        platform: "Google Meet",
        meetingUrl: "",
        startTime: "",
        endTime: "",
        batchId: "",
        agenda: "",
        description: "",
      });
      queryClient.invalidateQueries({ queryKey: ["student-admin-meetings"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to schedule meeting"),
  });

  const createResourceMutation = useMutation({
    mutationFn: (fd: FormData) => studentAdminApi.createResource(fd, apiPrefix),
    onSuccess: () => {
      toast.success("Learning resource uploaded");
      setResForm({
        title: "",
        description: "",
        type: "pdf",
        courseId: "",
        batchId: "",
        externalUrl: "",
        accessScope: "batch",
      });
      setResFile(null);
      queryClient.invalidateQueries({ queryKey: ["student-admin-resources"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Upload failed"),
  });

  const publishAnnMutation = useMutation({
    mutationFn: (p: any) => studentAdminApi.publishAnnouncement(p, apiPrefix),
    onSuccess: () => {
      toast.success("Announcement published");
      setAnnForm({
        title: "",
        content: "",
        priority: "normal",
        targetScope: "all_active",
        batchId: "",
        sendEmail: false,
      });
      queryClient.invalidateQueries({ queryKey: ["student-admin-announcements"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to publish"),
  });

  const replyTicketMutation = useMutation({
    mutationFn: ({ id, message, status }: any) =>
      studentAdminApi.replyTicket(id, { message, status }, apiPrefix),
    onSuccess: () => {
      toast.success("Reply sent");
      setTicketReply("");
      queryClient.invalidateQueries({ queryKey: ["student-admin-ticket-detail", selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ["student-admin-tickets"] });
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: studentAdminApi.updateSettings,
    onSuccess: () => {
      toast.success("Portal settings updated");
      queryClient.invalidateQueries({ queryKey: ["student-portal-settings"] });
    },
  });

  const students = studentsData?.students || [];
  const batchStudents = attBatchId
    ? students.filter((s: any) => (s.batchId?._id || s.batchId) === attBatchId)
    : [];

  const tabs: Array<{ key: TabKey; label: string; icon: any; superAdminOnly?: boolean }> = [
    { key: "overview", label: "Overview", icon: GraduationCap },
    { key: "students", label: "Students", icon: Users },
    { key: "courses", label: "Courses & Batches", icon: BookOpen },
    { key: "tasks", label: "Tasks & Grading", icon: CheckSquare },
    { key: "attendance", label: "Attendance", icon: Clock },
    { key: "meetings", label: "Meetings", icon: Video },
    { key: "resources", label: "Materials", icon: Upload },
    { key: "announcements", label: "Announcements", icon: Megaphone },
    { key: "support", label: "Support", icon: LifeBuoy },
    ...(isSuperAdmin ? [{ key: "settings" as TabKey, label: "Super Admin", icon: Settings }] : []),
  ];

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = lines.map((line) => {
      const [name, email, phone] = line.split(",").map((p) => p.trim());
      return { name, email, phone };
    });
    bulkCreateMutation.mutate({
      students: parsed,
      courseId: bulkCourseId || undefined,
      batchId: bulkBatchId || undefined,
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            {mode === "admin" ? "Student Management & LMS" : "Mentor Workspace"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {mode === "admin"
              ? "Manage students, courses, batches, assignments, attendance, meetings, and support."
              : "Manage your assigned students, evaluate submissions, mark attendance, and host sessions."}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowBulkModal(!showBulkModal)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold hover:bg-slate-50"
            >
              Batch Import
            </button>
            <button
              onClick={() => {
                setActiveTab("students");
                setShowCreateStudent(true);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Student</span>
            </button>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === t.key
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bulk Import Modal/Panel */}
      {showBulkModal && isAdmin && (
        <form
          onSubmit={handleBulkSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Batch Student Import (CSV lines: Name, Email, Phone)</h2>
            <button
              type="button"
              onClick={() => setShowBulkModal(false)}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={bulkCourseId}
              onChange={(e) => setBulkCourseId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Select Course (Optional)</option>
              {courses.map((c: any) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
            <select
              value={bulkBatchId}
              onChange={(e) => setBulkBatchId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Select Batch (Optional)</option>
              {batches.map((b: any) => (
                <option key={b._id} value={b._id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            required
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"Aarav Sharma, aarav@example.com, +919876543210\nPriya Patel, priya@example.com, +919876543211"}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={bulkCreateMutation.isPending}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
          >
            Import &amp; Send Invitations
          </button>
        </form>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {dashLoading ? (
            <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto my-12" />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: "Total Students", value: dashboard?.totalStudents ?? 0 },
                  { label: "Active Students", value: dashboard?.activeStudents ?? 0 },
                  { label: "Inactive / Suspended", value: (dashboard?.inactiveStudents ?? 0) + (dashboard?.suspendedStudents ?? 0) },
                  { label: "Pending Activation", value: dashboard?.pendingActivationStudents ?? 0 },
                  { label: "Active Batches", value: dashboard?.totalBatches ?? 0 },
                  { label: "Pending Tasks", value: dashboard?.pendingTasks ?? 0 },
                  { label: "Submitted Tasks", value: dashboard?.submittedTasks ?? 0 },
                  { label: "Overdue Tasks", value: dashboard?.overdueTasks ?? 0 },
                  { label: "Avg Attendance", value: `${dashboard?.averageAttendance ?? 0}%` },
                  { label: "Open Tickets", value: dashboard?.openTickets ?? 0 },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4"
                  >
                    <div className="text-xs text-slate-500">{stat.label}</div>
                    <div className="text-2xl font-extrabold mt-1">{stat.value}</div>
                  </div>
                ))}
              </div>

              {/* Student Fee Earnings, Pending Dues, Success & Failed Breakdown */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <IndianRupee className="w-4 h-4 text-emerald-600" />
                      Student Portal Fee Earnings &amp; Payment Health
                    </h2>
                    <p className="text-xs text-slate-500">
                      Live revenue collected from students, pending dues, and successful vs failed payment counts.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-4">
                    <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      Total Earnings (Collected)
                    </div>
                    <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                      ₹{(dashboard?.totalEarningsInr ?? 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {dashboard?.successfulPaymentsCount ?? 0} successful payments
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-4">
                    <div className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-300">
                      Pending Student Dues
                    </div>
                    <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-1">
                      ₹{(dashboard?.pendingDuesInr ?? 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {dashboard?.pendingPaymentsCount ?? 0} in-progress attempts
                    </div>
                  </div>

                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 p-4">
                    <div className="text-[11px] font-bold uppercase text-rose-700 dark:text-rose-300">
                      Failed Payments
                    </div>
                    <div className="text-2xl font-extrabold text-rose-700 dark:text-rose-400 mt-1">
                      {dashboard?.failedPaymentsCount ?? 0}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      ₹{(dashboard?.failedPaymentsInr ?? 0).toLocaleString("en-IN")} failed volume
                    </div>
                  </div>

                  <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 p-4">
                    <div className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
                      Total Assigned Fees
                    </div>
                    <div className="text-2xl font-extrabold text-blue-700 dark:text-blue-400 mt-1">
                      ₹{(dashboard?.totalAssignedFeeInr ?? 0).toLocaleString("en-IN")}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Across all enrolled fee plans
                    </div>
                  </div>
                </div>

                {/* Recent Fee Transactions */}
                <div className="pt-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Recent Student Fee Transactions
                  </div>
                  {!dashboard?.recentFeePayments || dashboard.recentFeePayments.length === 0 ? (
                    <div className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      No student fee transactions recorded yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[10px]">
                          <tr>
                            <th className="py-2 pr-3">Student</th>
                            <th className="py-2 pr-3">Phase</th>
                            <th className="py-2 pr-3">Source</th>
                            <th className="py-2 pr-3">Amount</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {dashboard.recentFeePayments.map((p: any) => (
                            <tr key={p._id}>
                              <td className="py-2 pr-3 font-semibold">
                                {p.studentName}{" "}
                                <span className="text-[10px] font-mono text-slate-400">({p.studentCode})</span>
                              </td>
                              <td className="py-2 pr-3">{p.phaseTitle}</td>
                              <td className="py-2 pr-3 capitalize">{p.paymentSource}</td>
                              <td className="py-2 pr-3 font-bold">₹{(p.amountInr || 0).toLocaleString("en-IN")}</td>
                              <td className="py-2 pr-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    p.status === "captured"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : p.status === "failed"
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-amber-100 text-amber-700"
                                  }`}
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="py-2 text-slate-500">
                                {new Date(p.createdAt).toLocaleDateString("en-IN")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: STUDENTS */}
      {activeTab === "students" && (
        <div className="space-y-6">
          {showCreateStudent && isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createStudentMutation.mutate({
                  ...newStudent,
                  skills: newStudent.skillsText
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  feePhases: newStudent.feePhases
                    .filter((p) => p.title.trim() && Number(p.amountInr) >= 0 && p.amountInr !== "")
                    .map((p) => ({
                      title: p.title.trim(),
                      amountInr: Number(p.amountInr),
                      dueDate: p.dueDate || undefined,
                    })),
                });
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Onboard New Student (Full Academic &amp; Portal Customization)</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateStudent(false)}
                  className="text-xs text-slate-400"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={newStudent.name}
                  onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={newStudent.email}
                  onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={newStudent.phone}
                  onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  placeholder="College / University Name"
                  value={newStudent.collegeName}
                  onChange={(e) => setNewStudent({ ...newStudent, collegeName: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  placeholder="Field / Branch (e.g. B.Tech CSE, BCA)"
                  value={newStudent.fieldOfStudy}
                  onChange={(e) => setNewStudent({ ...newStudent, fieldOfStudy: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <select
                  value={newStudent.semester}
                  onChange={(e) => setNewStudent({ ...newStudent, semester: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  {[
                    "1st Semester",
                    "2nd Semester",
                    "3rd Semester",
                    "4th Semester",
                    "5th Semester",
                    "6th Semester",
                    "7th Semester",
                    "8th Semester",
                    "Graduated",
                  ].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={newStudent.courseId}
                  onChange={(e) => setNewStudent({ ...newStudent, courseId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">Assign Course</option>
                  {courses.map((c: any) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={newStudent.batchId}
                  onChange={(e) => setNewStudent({ ...newStudent, batchId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">Assign Batch</option>
                  {batches.map((b: any) => (
                    <option key={b._id} value={b._id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newStudent.mentorId}
                  onChange={(e) => setNewStudent({ ...newStudent, mentorId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">Assign Mentor</option>
                  {mentors.map((m: any) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
                <select
                  value={newStudent.mode}
                  onChange={(e) => setNewStudent({ ...newStudent, mode: e.target.value as "online" | "offline" })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="online">Mode: Online</option>
                  <option value="offline">Mode: Offline</option>
                </select>
                <input
                  type="text"
                  placeholder="Time Slot (e.g. 10:00 AM - 01:00 PM)"
                  value={newStudent.timeSlot}
                  onChange={(e) => setNewStudent({ ...newStudent, timeSlot: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  placeholder="Skills (comma-separated, e.g. React, Node.js)"
                  value={newStudent.skillsText}
                  onChange={(e) => setNewStudent({ ...newStudent, skillsText: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={newStudent.joiningDate}
                    onChange={(e) => setNewStudent({ ...newStudent, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                    Expected Completion Date
                  </label>
                  <input
                    type="date"
                    value={newStudent.completionDate}
                    onChange={(e) => setNewStudent({ ...newStudent, completionDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              {/* Optional Fee Structure & Phase Builder */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                      Fee Structure &amp; Phases (Optional)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Define how much fee to collect in each phase. You can edit prices anytime later too.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {newStudent.feePhases.length > 0 && (
                      <span className="text-xs font-mono font-extrabold text-emerald-600">
                        Total: ₹
                        {newStudent.feePhases
                          .reduce((s, p) => s + (Number(p.amountInr) || 0), 0)
                          .toLocaleString("en-IN")}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setNewStudent({
                          ...newStudent,
                          feePhases: [
                            ...newStudent.feePhases,
                            {
                              title: `Phase ${newStudent.feePhases.length + 1}`,
                              amountInr: "",
                              dueDate: "",
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Fee Phase
                    </button>
                  </div>
                </div>

                {newStudent.feePhases.length > 0 && (
                  <div className="space-y-2">
                    {newStudent.feePhases.map((phase, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50"
                      >
                        <input
                          type="text"
                          required
                          placeholder={`Phase ${idx + 1} Title (e.g. Registration)`}
                          value={phase.title}
                          onChange={(e) => {
                            const next = [...newStudent.feePhases];
                            next[idx].title = e.target.value;
                            setNewStudent({ ...newStudent, feePhases: next });
                          }}
                          className="sm:col-span-5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          type="number"
                          required
                          min="0"
                          placeholder="Amount (₹)"
                          value={phase.amountInr}
                          onChange={(e) => {
                            const next = [...newStudent.feePhases];
                            next[idx].amountInr = e.target.value;
                            setNewStudent({ ...newStudent, feePhases: next });
                          }}
                          className="sm:col-span-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold"
                        />
                        <input
                          type="date"
                          value={phase.dueDate}
                          onChange={(e) => {
                            const next = [...newStudent.feePhases];
                            next[idx].dueDate = e.target.value;
                            setNewStudent({ ...newStudent, feePhases: next });
                          }}
                          className="sm:col-span-3 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewStudent({
                              ...newStudent,
                              feePhases: newStudent.feePhases.filter((_, i) => i !== idx),
                            })
                          }
                          className="sm:col-span-1 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <input
                      type="text"
                      placeholder="Optional fee notes for student"
                      value={newStudent.feeNotes}
                      onChange={(e) => setNewStudent({ ...newStudent, feeNotes: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={createStudentMutation.isPending}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Create Student &amp; Send Invitation
              </button>
            </form>
          )}

          {/* Search & Filter */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, email, or Student ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending_activation">Pending Activation</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
              <option value="completed">Completed</option>
            </select>
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="all">All Batches</option>
              {batches.map((b: any) => (
                <option key={b._id} value={b._id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Batch</th>
                    <th className="py-2 pr-3">Fees</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.map((s: any) => (
                    <tr key={s._id}>
                      <td className="py-3 pr-3 font-mono font-bold">{s.studentId}</td>
                      <td className="py-3 pr-3">
                        <div className="font-bold">{s.name}</div>
                        <div className="text-slate-400">{s.email}</div>
                      </td>
                      <td className="py-3 pr-3">{s.batchId?.name || "—"}</td>
                      <td className="py-3 pr-3 font-mono text-[11px]">
                        {s.feePlan ? (
                          <div>
                            <div className="font-bold text-slate-800 dark:text-slate-100">
                              ₹{Number(s.feePlan.paidAmountInr || 0).toLocaleString("en-IN")} / ₹
                              {Number(s.feePlan.totalAmountInr || 0).toLocaleString("en-IN")}
                            </div>
                            <span
                              className={`text-[9px] font-bold uppercase ${
                                s.feePlan.status === "paid"
                                  ? "text-emerald-600"
                                  : s.feePlan.status === "partially_paid"
                                  ? "text-amber-600"
                                  : "text-rose-500"
                              }`}
                            >
                              {s.feePlan.status.replace("_", " ")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not Set</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => setSelectedStudentId(s._id)}
                          className="text-blue-600 hover:underline font-bold"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-5">
              {!selectedStudentId || !studentDetail ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                  Select a student to view progress, activity, and account controls.
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                  <div>
                    <div className="text-xs font-mono text-blue-600">
                      {studentDetail.student.studentId}
                    </div>
                    <h3 className="text-lg font-extrabold">{studentDetail.student.name}</h3>
                    <div className="text-xs text-slate-500">{studentDetail.student.email}</div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Progress</div>
                      <div className="font-extrabold text-sm">
                        {studentDetail.progress?.overallProgressPercent ?? 0}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Attendance</div>
                      <div className="font-extrabold text-sm">
                        {studentDetail.progress?.attendance?.percentage ?? 0}%
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                      <div className="text-slate-400">Approved</div>
                      <div className="font-extrabold text-sm">
                        {studentDetail.progress?.tasks?.approved ?? 0}
                      </div>
                    </div>
                  </div>

                  {/* Fee Summary & Controls */}
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-emerald-600" /> Fee Status
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          studentDetail.feePlan?.status === "paid"
                            ? "bg-emerald-100 text-emerald-700"
                            : studentDetail.feePlan?.status === "partially_paid"
                            ? "bg-amber-100 text-amber-700"
                            : studentDetail.feePlan
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {studentDetail.feePlan?.status?.replace("_", " ") || "unassigned"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div>
                        <div className="text-slate-400">Total</div>
                        <div className="font-mono font-extrabold">
                          ₹{Number(studentDetail.feePlan?.totalAmountInr || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div>
                        <div className="text-emerald-600">Paid</div>
                        <div className="font-mono font-extrabold text-emerald-600">
                          ₹{Number(studentDetail.feePlan?.paidAmountInr || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div>
                        <div className="text-amber-600">Pending</div>
                        <div className="font-mono font-extrabold text-amber-600">
                          ₹{Number(studentDetail.feePlan?.pendingAmountInr || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>
                    {(studentDetail.feePlan?.phases || []).length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                        {studentDetail.feePlan.phases.map((ph: any) => (
                          <div key={ph._id} className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium">
                              P{ph.phaseNumber}: {ph.title}
                            </span>
                            <span className="font-mono shrink-0">
                              ₹{Number(ph.paidAmountInr || 0).toLocaleString("en-IN")}/₹
                              {Number(ph.amountInr || 0).toLocaleString("en-IN")}{" "}
                              <span className="uppercase text-[9px] font-bold text-slate-400">
                                ({ph.status.replace("_", " ")})
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setShowFeeEditorModal(true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <IndianRupee className="w-3 h-3" /> Edit Fees &amp; Record Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowFeeAuditModal(true)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <History className="w-3 h-3" /> Fee Audit Log (
                        {(studentDetail.feeAuditLogs || []).length})
                      </button>
                    </div>
                  </div>

                  {/* Fee Editor & Audit Modals */}
                  <StudentFeeEditorModal
                    open={showFeeEditorModal}
                    onClose={() => setShowFeeEditorModal(false)}
                    student={studentDetail.student}
                    feePlan={studentDetail.feePlan}
                    apiPrefix={apiPrefix}
                  />
                  <StudentFeeAuditModal
                    open={showFeeAuditModal}
                    onClose={() => setShowFeeAuditModal(false)}
                    student={studentDetail.student}
                    feePlan={studentDetail.feePlan}
                    payments={studentDetail.feePayments || []}
                    auditLogs={studentDetail.feeAuditLogs || []}
                  />

                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        onClick={() => resendInviteMutation.mutate(studentDetail.student._id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Mail className="w-3.5 h-3.5" /> Resend Invite
                      </button>
                      <button
                        onClick={() => resetAccessMutation.mutate(studentDetail.student._id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset Access
                      </button>
                      {studentDetail.student.status !== "suspended" ? (
                        <button
                          onClick={() =>
                            statusMutation.mutate({
                              id: studentDetail.student._id,
                              status: "suspended",
                              suspensionReason: "Suspended by administrator",
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" /> Suspend
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            statusMutation.mutate({
                              id: studentDetail.student._id,
                              status: "active",
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-bold uppercase text-slate-400">
                      Recent Activity Logs
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 text-[11px]">
                      {(studentDetail.auditLogs || []).map((log: any) => (
                        <div key={log._id} className="p-2 rounded bg-slate-50 dark:bg-slate-800/50">
                          <span className="font-bold">{log.action}</span> by {log.actorName} •{" "}
                          {new Date(log.createdAt).toLocaleString()}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: COURSES & BATCHES */}
      {activeTab === "courses" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold">Courses ({courses.length})</h2>
            {isAdmin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createCourseMutation.mutate(courseForm);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
              >
                <input
                  type="text"
                  required
                  placeholder="Course Code (e.g. FSD-101)"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Course Title"
                  value={courseForm.title}
                  onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  Create Course
                </button>
              </form>
            )}
            <div className="space-y-2">
              {courses.map((c: any) => (
                <div
                  key={c._id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-blue-600">{c.code}</span> —{" "}
                    <span className="font-bold">{c.title}</span>
                  </div>
                  <span className="text-slate-400">{c.durationWeeks} weeks</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold">Batches ({batches.length})</h2>
            {isAdmin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createBatchMutation.mutate(batchForm);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
              >
                <input
                  type="text"
                  required
                  placeholder="Batch Code (e.g. B-2026-A)"
                  value={batchForm.code}
                  onChange={(e) => setBatchForm({ ...batchForm, code: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Batch Name"
                  value={batchForm.name}
                  onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <select
                  required
                  value={batchForm.courseId}
                  onChange={(e) => setBatchForm({ ...batchForm, courseId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="">Select Course</option>
                  {courses.map((c: any) => (
                    <option key={c._id} value={c._id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={batchForm.mentorId}
                  onChange={(e) => setBatchForm({ ...batchForm, mentorId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="">Assign Mentor</option>
                  {mentors.map((m: any) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  Create Batch
                </button>
              </form>
            )}
            <div className="space-y-2">
              {batches.map((b: any) => (
                <div
                  key={b._id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-blue-600">{b.code}</span> —{" "}
                    <span className="font-bold">{b.name}</span>
                    <div className="text-slate-400">
                      {b.courseId?.title} • Mentor: {b.mentorId?.name || "Unassigned"}
                    </div>
                  </div>
                  <span className="uppercase text-[10px] font-bold">{b.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: TASKS & GRADING */}
      {activeTab === "tasks" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData();
              Object.entries(taskForm).forEach(([k, v]) => fd.append(k, String(v)));
              if (taskFiles) {
                Array.from(taskFiles).forEach((f) => fd.append("referenceDocuments", f));
              }
              createTaskMutation.mutate(fd);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold">Assign New Task</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Task Title"
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                required
                value={taskForm.batchId}
                onChange={(e) => setTaskForm({ ...taskForm, batchId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">Select Batch</option>
                {batches.map((b: any) => (
                  <option key={b._id} value={b._id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                required
                value={taskForm.deadline}
                onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Detailed Instructions..."
              value={taskForm.instructions}
              onChange={(e) => setTaskForm({ ...taskForm, instructions: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="file"
                multiple
                onChange={(e) => setTaskFiles(e.target.files)}
                className="text-xs text-slate-500"
              />
              <button
                type="submit"
                disabled={createTaskMutation.isPending}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Assign Task to Batch
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-3">
              {tasks.map((t: any) => (
                <div
                  key={t._id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm">{t.title}</div>
                    <span className="text-xs text-slate-400">
                      {t.submittedCount}/{t.assignmentCount} submitted
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(t.assignments || []).map((a: any) => (
                      <div
                        key={a._id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs"
                      >
                        <span>
                          {a.studentId?.name} ({a.studentId?.studentId})
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{a.status}</span>
                          <button
                            onClick={() => setSelectedAssignmentId(a._id)}
                            className="text-blue-600 hover:underline font-bold"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6">
              {!selectedAssignmentId || !assignmentDetail ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                  Select a student submission to review, request revision, or approve.
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                  <div>
                    <div className="text-xs text-blue-600 font-bold">
                      {assignmentDetail.assignment.studentId?.name} •{" "}
                      {assignmentDetail.assignment.status}
                    </div>
                    <h3 className="text-base font-extrabold">
                      {assignmentDetail.assignment.taskId?.title}
                    </h3>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-slate-400">
                      Submissions ({assignmentDetail.submissions?.length || 0})
                    </div>
                    {assignmentDetail.submissions?.map((sub: any) => (
                      <div
                        key={sub._id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs space-y-1.5"
                      >
                        <div className="font-bold">
                          Version {sub.version} • {new Date(sub.submittedAt).toLocaleString()}
                        </div>
                        {sub.comments && <p>{sub.comments}</p>}
                        {sub.files?.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {sub.files.map((f: any) => (
                              <a
                                key={f.fileId}
                                href={studentAdminApi.getSubmissionFileDownloadUrl(
                                  assignmentDetail.assignment._id,
                                  f.fileId,
                                  apiPrefix
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border text-[11px] font-semibold"
                              >
                                <Download className="w-3 h-3 text-blue-600" /> {f.originalName}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      evaluateMutation.mutate({
                        id: selectedAssignmentId,
                        payload: evalForm,
                      });
                    }}
                    className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={evalForm.action}
                        onChange={(e) => setEvalForm({ ...evalForm, action: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      >
                        <option value="Approved">Approve</option>
                        <option value="Revision Required">Request Revision</option>
                        <option value="Under Review">Mark Under Review</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Marks"
                        value={evalForm.marks}
                        onChange={(e) => setEvalForm({ ...evalForm, marks: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      required
                      placeholder="Evaluation remarks..."
                      value={evalForm.remarks}
                      onChange={(e) => setEvalForm({ ...evalForm, remarks: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={evaluateMutation.isPending}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                    >
                      Save Evaluation
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ATTENDANCE */}
      {activeTab === "attendance" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold">Mark Batch Attendance</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={attBatchId}
                onChange={(e) => setAttBatchId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">Select Batch</option>
                {batches.map((b: any) => (
                  <option key={b._id} value={b._id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="text"
                value={attTitle}
                onChange={(e) => setAttTitle(e.target.value)}
                placeholder="Session Title"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>

            {attBatchId && (
              <div className="space-y-2">
                {batchStudents.length === 0 ? (
                  <p className="text-xs text-slate-400">No students in this batch.</p>
                ) : (
                  <>
                    {batchStudents.map((st: any) => (
                      <div
                        key={st._id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold">
                          {st.name} ({st.studentId})
                        </span>
                        <select
                          value={attMap[st._id] || "Present"}
                          onChange={(e) =>
                            setAttMap({ ...attMap, [st._id]: e.target.value as any })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        >
                          <option value="Present">Present</option>
                          <option value="Absent">Absent</option>
                          <option value="Late">Late</option>
                          <option value="Excused">Excused</option>
                        </select>
                      </div>
                    ))}
                    <button
                      onClick={() => {
                        const records = batchStudents.map((st: any) => ({
                          studentId: st._id,
                          status: attMap[st._id] || "Present",
                        }));
                        markAttendanceMutation.mutate({
                          batchId: attBatchId,
                          date: attDate,
                          title: attTitle,
                          records,
                        });
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                    >
                      Save Attendance
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Correction Requests */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Student Correction Requests</h2>
            {correctionRequests.length === 0 ? (
              <p className="text-xs text-slate-400">No correction requests.</p>
            ) : (
              correctionRequests.map((cr: any) => (
                <div
                  key={cr._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold">
                      {cr.studentId?.name} • {cr.date} ({cr.currentStatus} → {cr.requestedStatus})
                    </div>
                    <div className="text-slate-500">{cr.reason}</div>
                  </div>
                  {cr.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          reviewCorrectionMutation.mutate({ id: cr._id, status: "approved" })
                        }
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() =>
                          reviewCorrectionMutation.mutate({ id: cr._id, status: "rejected" })
                        }
                        className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="uppercase font-bold text-blue-600">{cr.status}</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: MEETINGS */}
      {activeTab === "meetings" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMeetingMutation.mutate(meetingForm);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold">Schedule Online Meeting</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Meeting Title"
                value={meetingForm.title}
                onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={meetingForm.platform}
                onChange={(e) => setMeetingForm({ ...meetingForm, platform: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="Google Meet">Google Meet</option>
                <option value="Zoom">Zoom</option>
                <option value="Microsoft Teams">Microsoft Teams</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="url"
                required
                placeholder="https://meet.google.com/..."
                value={meetingForm.meetingUrl}
                onChange={(e) => setMeetingForm({ ...meetingForm, meetingUrl: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="datetime-local"
                required
                value={meetingForm.startTime}
                onChange={(e) => setMeetingForm({ ...meetingForm, startTime: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="datetime-local"
                required
                value={meetingForm.endTime}
                onChange={(e) => setMeetingForm({ ...meetingForm, endTime: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={meetingForm.batchId}
                onChange={(e) => setMeetingForm({ ...meetingForm, batchId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">Select Batch</option>
                {batches.map((b: any) => (
                  <option key={b._id} value={b._id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Schedule Meeting
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {meetings.map((m: any) => (
              <div
                key={m._id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs space-y-1.5"
              >
                <div className="font-bold text-sm">{m.title}</div>
                <div className="text-slate-500">
                  {m.platform} • {new Date(m.startTime).toLocaleString()}
                </div>
                <a
                  href={m.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline font-semibold inline-block"
                >
                  {m.meetingUrl}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: RESOURCES */}
      {activeTab === "resources" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData();
              Object.entries(resForm).forEach(([k, v]) => fd.append(k, String(v)));
              if (resFile) fd.append("file", resFile);
              createResourceMutation.mutate(fd);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold">Upload Learning Material</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Resource Title"
                value={resForm.title}
                onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={resForm.type}
                onChange={(e) => setResForm({ ...resForm, type: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="pdf">PDF Notes</option>
                <option value="document">Document</option>
                <option value="presentation">Presentation</option>
                <option value="video">Video</option>
                <option value="tutorial_url">Tutorial URL</option>
                <option value="project_guideline">Project Guideline</option>
              </select>
              <select
                value={resForm.batchId}
                onChange={(e) => setResForm({ ...resForm, batchId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">Target Batch (or All)</option>
                {batches.map((b: any) => (
                  <option key={b._id} value={b._id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                placeholder="External Video / Tutorial URL (Optional)"
                value={resForm.externalUrl}
                onChange={(e) => setResForm({ ...resForm, externalUrl: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="file"
                onChange={(e) => setResFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Publish Material
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {resources.map((r: any) => (
              <div
                key={r._id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs space-y-2"
              >
                <div className="font-bold text-sm">{r.title}</div>
                <div className="text-slate-400 uppercase">{r.type}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ANNOUNCEMENTS */}
      {activeTab === "announcements" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              publishAnnMutation.mutate(annForm);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold">Publish Announcement</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Announcement Title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={annForm.priority}
                onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
              <select
                value={annForm.targetScope}
                onChange={(e) => setAnnForm({ ...annForm, targetScope: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all_active">All Active Students</option>
                <option value="batch">Specific Batch</option>
              </select>
            </div>
            {annForm.targetScope === "batch" && (
              <select
                value={annForm.batchId}
                onChange={(e) => setAnnForm({ ...annForm, batchId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="">Select Batch</option>
                {batches.map((b: any) => (
                  <option key={b._id} value={b._id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            )}
            <textarea
              rows={3}
              required
              placeholder="Announcement message..."
              value={annForm.content}
              onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Publish Announcement
            </button>
          </form>

          <div className="space-y-3">
            {announcements.map((a: any) => (
              <div
                key={a._id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs"
              >
                <div className="font-bold text-sm">{a.title}</div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">{a.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SUPPORT */}
      {activeTab === "support" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5">
            {tickets.map((t: any) => (
              <button
                key={t._id}
                onClick={() => setSelectedTicketId(t._id)}
                className={`w-full text-left p-4 rounded-2xl border text-xs ${
                  selectedTicketId === t._id
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-500"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex justify-between font-bold">
                  <span>{t.ticketNumber}</span>
                  <span>{t.status}</span>
                </div>
                <div className="text-sm font-bold mt-1">{t.subject}</div>
                <div className="text-slate-400 mt-0.5">{t.studentId?.name}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-7">
            {!selectedTicketId || !ticketDetail ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                Select a ticket to respond.
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="font-bold text-base">{ticketDetail.ticket.subject}</div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {ticketDetail.messages.map((m: any) => (
                    <div
                      key={m._id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                    >
                      <div className="font-bold">
                        {m.senderName} ({m.senderRole})
                      </div>
                      <p className="mt-1">{m.message}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    replyTicketMutation.mutate({
                      id: selectedTicketId,
                      message: ticketReply,
                      status: ticketStatus,
                    });
                  }}
                  className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800"
                >
                  <div className="flex gap-2">
                    <select
                      value={ticketStatus}
                      onChange={(e) => setTicketStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <option value="In Progress">In Progress</option>
                      <option value="Waiting for Student">Waiting for Student</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Reply to student..."
                      value={ticketReply}
                      onChange={(e) => setTicketReply(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                    >
                      Send
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: SUPER ADMIN SETTINGS & AUDIT LOGS */}
      {activeTab === "settings" && isSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold">Super Admin Portal Settings</h2>
            {portalSettings && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span>Configured Timezone</span>
                  <span className="font-bold">{portalSettings.timezone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Max Upload Size</span>
                  <span className="font-bold">{portalSettings.maxUploadSizeMb} MB</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Auto-Overdue Detection</span>
                  <button
                    onClick={() =>
                      updateSettingsMutation.mutate({
                        autoOverdueEnabled: !portalSettings.autoOverdueEnabled,
                      })
                    }
                    className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold"
                  >
                    {portalSettings.autoOverdueEnabled ? "Enabled" : "Disabled"}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span>Email Notifications</span>
                  <button
                    onClick={() =>
                      updateSettingsMutation.mutate({
                        enableEmailNotifications: !portalSettings.enableEmailNotifications,
                      })
                    }
                    className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold"
                  >
                    {portalSettings.enableEmailNotifications ? "Enabled" : "Disabled"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Student Portal Audit Logs</h2>
            <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
              {auditLogs.map((l: any) => (
                <div key={l._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-bold">{l.action}</span> • {l.actorName} ({l.actorRole}) •{" "}
                  {new Date(l.createdAt).toLocaleString()}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
