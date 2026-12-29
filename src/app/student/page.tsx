"use client";

import React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import {
  CheckSquare,
  Clock,
  Video,
  Award,
  TrendingUp,
  Bell,
  Megaphone,
  Calendar,
  ArrowRight,
  UserCheck,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

export default function StudentDashboardPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: studentApi.getDashboard,
  });

  const markReadMutation = useMutation({
    mutationFn: studentApi.markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
  });

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-xs font-semibold uppercase tracking-wider">
          Loading Student Dashboard...
        </span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <span className="text-sm font-medium">
          {(error as any)?.response?.data?.message || "Failed to load student dashboard."}
        </span>
      </div>
    );
  }

  const {
    student,
    stats,
    upcomingDeadlines = [],
    upcomingMeetings = [],
    announcements = [],
    recentFeedback = [],
    notifications = [],
  } = data;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold">
            <span>{student.studentId}</span>
            <span>•</span>
            <span className="capitalize">{student.status?.replace("_", " ")}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Welcome back, {student.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {student.courseId?.title ? (
              <>
                Enrolled in <strong className="text-slate-700 dark:text-slate-200">{student.courseId.title}</strong>
                {student.batchId?.name ? ` (${student.batchId.name})` : ""}
              </>
            ) : (
              "Your learning workspace is active."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {student.mentorId && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Assigned Mentor
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {student.mentorId.name}
                </div>
              </div>
            </div>
          )}

          <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 min-w-[160px]">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <span>Course Progress</span>
              <span className="text-blue-600 dark:text-blue-400 font-extrabold">
                {stats.overallProgressPercent}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-500"
                style={{ width: `${stats.overallProgressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/student/tasks"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Assignments</span>
            <CheckSquare className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold mt-2">{stats.pendingAssignmentsCount}</div>
          <div className="text-xs text-slate-400 mt-1">
            {stats.completedAssignmentsCount} completed &amp; approved
          </div>
        </Link>

        <Link
          href="/student/attendance"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Attendance Rate</span>
            <Clock className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold mt-2">{stats.attendancePercentage}%</div>
          <div className="text-xs text-slate-400 mt-1">Based on scheduled sessions</div>
        </Link>

        <Link
          href="/student/meetings"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Upcoming Meetings</span>
            <Video className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-extrabold mt-2">{upcomingMeetings.length}</div>
          <div className="text-xs text-slate-400 mt-1">Scheduled live sessions</div>
        </Link>

        <Link
          href="/student/certificates"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Issued Certificates</span>
            <Award className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-extrabold mt-2">{stats.issuedCertificatesCount}</div>
          <div className="text-xs text-slate-400 mt-1">Verified credentials</div>
        </Link>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Deadlines */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                Upcoming Deadlines
              </h2>
              <Link
                href="/student/tasks"
                className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
              >
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No upcoming assignment deadlines right now.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingDeadlines.map((item: any) => (
                  <div
                    key={item._id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.taskId?.title || "Task"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Due: {new Date(item.dueDate).toLocaleString()}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Meetings */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Video className="w-4 h-4 text-indigo-600" />
                Upcoming Online Meetings
              </h2>
              <Link
                href="/student/meetings"
                className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
              >
                All meetings <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {upcomingMeetings.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No upcoming meetings scheduled.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingMeetings.map((mtg: any) => (
                  <div
                    key={mtg._id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold">{mtg.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {new Date(mtg.startTime).toLocaleString()} • {mtg.platform} ({mtg.timezone})
                      </div>
                    </div>
                    {mtg.meetingUrl && (
                      <a
                        href={mtg.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold text-center transition-colors"
                      >
                        Join Session
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Feedback */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Recent Mentor Feedback
              </h2>
              <Link href="/student/progress" className="text-xs font-semibold text-blue-600 hover:underline">
                Full progress
              </Link>
            </div>
            {recentFeedback.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No evaluations or feedback recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {recentFeedback.map((fb: any) => (
                  <div
                    key={fb._id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{fb.taskId?.title || "Task Evaluation"}</span>
                      {typeof fb.marks === "number" && (
                        <span className="text-xs font-extrabold text-blue-600">
                          {fb.marks} / {fb.maxMarks}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{fb.remarks}</p>
                    <div className="text-[11px] text-slate-400 mt-1">
                      By {fb.reviewerName} • {new Date(fb.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Announcements & Notifications */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-blue-600" />
                Latest Announcements
              </h2>
              <Link href="/student/announcements" className="text-xs font-semibold text-blue-600 hover:underline">
                View all
              </Link>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No announcements yet.</p>
            ) : (
              <div className="space-y-3">
                {announcements.map((ann: any) => (
                  <div
                    key={ann._id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {ann.title}
                      </span>
                      {ann.priority !== "normal" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          {ann.priority}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3">
                      {ann.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                Notifications
              </h2>
              <span className="text-xs font-bold text-slate-400">
                {stats.unreadNotificationsCount} unread
              </span>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">You are all caught up.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 6).map((n: any) => (
                  <div
                    key={n._id}
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate(n._id);
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      n.isRead
                        ? "bg-slate-50/60 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800"
                        : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{n.title}</span>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
