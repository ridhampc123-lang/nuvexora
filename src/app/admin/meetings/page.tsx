"use client";

import React, { useState } from "react";
import { AdminDataTable, Column } from "@/components/admin/admin-data-table";
import {
  useAdminMeetingsQuery,
  useCreateAdminMeetingMutation,
  useUpdateAdminMeetingMutation,
  useDeleteAdminMeetingMutation,
  useAdminEmployeesQuery,
} from "@/hooks/use-api-queries";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Plus,
  Video,
  Calendar,
  Clock,
  Globe,
  Users,
  ExternalLink,
  Sparkles,
  Link as LinkIcon,
  History,
  CheckCircle2,
} from "lucide-react";
import { MeetingRoomModal } from "@/components/common/meeting-room-modal";
import { toast } from "sonner";

function isMeetingPast(m: any): boolean {
  if (!m) return false;
  if (m.status === "completed" || m.status === "cancelled") return true;
  if (!m.meetingDate) return false;

  const mDate = new Date(m.meetingDate);
  if (isNaN(mDate.getTime())) return false;

  const now = new Date();
  let hours = 23;
  let minutes = 59;

  if (m.timeSlot && typeof m.timeSlot === "string") {
    const parts = m.timeSlot.split(/[-–—]|to/i);
    const timeStr = (parts.length > 1 ? parts[1] : parts[0]).trim();
    const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (match) {
      let h = parseInt(match[1], 10);
      const min = parseInt(match[2], 10);
      const meridiem = match[3] ? match[3].toUpperCase() : null;
      if (meridiem === "PM" && h < 12) h += 12;
      if (meridiem === "AM" && h === 12) h = 0;
      hours = h;
      minutes = min;
    }
  }

  const end = new Date(mDate);
  end.setHours(hours, minutes, 0, 0);
  return end.getTime() < now.getTime();
}

export default function MeetingsPage() {
  const { data: meetings = [], isLoading } = useAdminMeetingsQuery();
  const { data: employees = [] } = useAdminEmployeesQuery();
  const createMeeting = useCreateAdminMeetingMutation();
  const updateMeeting = useUpdateAdminMeetingMutation();
  const deleteMeeting = useDeleteAdminMeetingMutation();

  const [viewMode, setViewMode] = useState<"upcoming" | "past">("upcoming");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<any>(null);
  const [selectedMeetingForRoom, setSelectedMeetingForRoom] = useState<any>(null);
  const [isRoomOpen, setIsRoomOpen] = useState(false);

  // Split and sort meetings into upcoming/current vs past
  const upcomingMeetings = React.useMemo(() => {
    return meetings
      .filter((m: any) => !isMeetingPast(m))
      .sort((a: any, b: any) => new Date(a.meetingDate).getTime() - new Date(b.meetingDate).getTime());
  }, [meetings]);

  const pastMeetings = React.useMemo(() => {
    return meetings
      .filter((m: any) => isMeetingPast(m))
      .sort((a: any, b: any) => new Date(b.meetingDate).getTime() - new Date(a.meetingDate).getTime());
  }, [meetings]);

  const displayedMeetings = viewMode === "upcoming" ? upcomingMeetings : pastMeetings;

  const [formData, setFormData] = useState({
    title: "Technical Strategy Consultation",
    organizerName: "Softverra Admin",
    organizerEmail: "admin@softverra.tech",
    companyName: "",
    meetingDate: "",
    timeSlot: "",
    timezone: "UTC",
    topic: "",
    status: "scheduled",
    meetingLink: "",
    invitedEmployees: [] as string[],
  });

  const openDrawer = (meeting?: any) => {
    if (meeting) {
      setEditingMeeting(meeting);
      setFormData({
        title: meeting.title,
        organizerName: meeting.organizerName,
        organizerEmail: meeting.organizerEmail,
        companyName: meeting.companyName || "",
        meetingDate: meeting.meetingDate ? new Date(meeting.meetingDate).toISOString().split("T")[0] : "",
        timeSlot: meeting.timeSlot,
        timezone: meeting.timezone,
        topic: meeting.topic,
        status: meeting.status,
        meetingLink: meeting.meetingLink || "",
        invitedEmployees: (meeting.invitedEmployees || []).map((e: any) => String(e._id || e.id || e)),
      });
    } else {
      setEditingMeeting(null);
      setFormData({
        title: "Technical Strategy Consultation",
        organizerName: "Softverra Admin",
        organizerEmail: "admin@softverra.tech",
        companyName: "Softverra Technologies",
        meetingDate: new Date().toISOString().split("T")[0],
        timeSlot: "10:00 AM - 11:00 AM",
        timezone: "UTC",
        topic: "",
        status: "scheduled",
        meetingLink: `https://meet.jit.si/Softverra-${Date.now().toString(36)}`,
        invitedEmployees: [],
      });
    }
    setIsDrawerOpen(true);
  };

  const toggleEmployee = (uid: string) => {
    setFormData((prev) => ({
      ...prev,
      invitedEmployees: prev.invitedEmployees.includes(uid)
        ? prev.invitedEmployees.filter((id) => id !== uid)
        : [...prev.invitedEmployees, uid],
    }));
  };

  const generateInstantRoom = () => {
    const link = `https://meet.jit.si/Softverra-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`;
    setFormData((prev) => ({ ...prev, meetingLink: link }));
    toast.success("Instant secure room link generated!");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...formData,
      meetingDate: formData.meetingDate ? new Date(formData.meetingDate).toISOString() : undefined,
    };

    if (editingMeeting) {
      updateMeeting.mutate(
        { id: editingMeeting._id, ...payload },
        {
          onSuccess: () => {
            setIsDrawerOpen(false);
            toast.success("Meeting updated successfully");
          },
        }
      );
    } else {
      createMeeting.mutate(payload, {
        onSuccess: () => {
          setIsDrawerOpen(false);
          toast.success("Meeting scheduled and employees notified!");
        },
      });
    }
  };

  const columns: Column<any>[] = [
    {
      header: "Meeting",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Video className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white">{row.title}</div>
            <div className="text-[10px] text-slate-500">{row.topic || "General Discussion"}</div>
          </div>
        </div>
      ),
    },
    {
      header: "Organizer",
      cell: (row) => (
        <div>
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{row.organizerName}</div>
          <div className="text-[10px] text-slate-500">{row.companyName || row.organizerEmail}</div>
        </div>
      ),
    },
    {
      header: "Schedule",
      cell: (row) => (
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 font-semibold">
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
            {new Date(row.meetingDate).toLocaleDateString()}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
            <Clock className="w-3 h-3" />
            {row.timeSlot} ({row.timezone})
          </div>
        </div>
      ),
    },
    {
      header: "Attendees",
      cell: (row) => {
        const list = Array.isArray(row.invitedEmployees) ? row.invitedEmployees : [];
        if (list.length === 0) {
          return <span className="text-[11px] text-slate-400">Open Session</span>;
        }
        return (
          <div className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {list.length} Employee{list.length > 1 ? "s" : ""}
            </span>
          </div>
        );
      },
    },
    {
      header: "Status",
      cell: (row) => {
        const isPast = isMeetingPast(row);
        const isExpired = isPast && row.status === "scheduled";

        return (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              row.status === "completed"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                : row.status === "cancelled"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
                : isExpired
                ? "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30"
                : "bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30"
            }`}
          >
            {isExpired ? "Expired" : row.status}
          </span>
        );
      },
    },
    {
      header: "Join Room",
      cell: (row) => (
        <button
          type="button"
          onClick={() => {
            setSelectedMeetingForRoom(row);
            setIsRoomOpen(true);
          }}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 transition-colors"
        >
          <Video className="w-3.5 h-3.5 text-indigo-500" />
          <span>Launch Room</span>
        </button>
      ),
    },
    {
      header: "Actions",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => openDrawer(row)}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Edit
          </button>
          <button
            onClick={() => {
              if (confirm(`Are you sure you want to cancel and delete "${row.title}"?`)) {
                deleteMeeting.mutate(row._id);
              }
            }}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Quick View Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("upcoming")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === "upcoming"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Current & Upcoming</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                viewMode === "upcoming"
                  ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-400"
                  : "bg-slate-200/70 dark:bg-slate-800 text-slate-500"
              }`}
            >
              {upcomingMeetings.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("past")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === "past"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Past Meetings</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                viewMode === "past"
                  ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-400"
                  : "bg-slate-200/70 dark:bg-slate-800 text-slate-500"
              }`}
            >
              {pastMeetings.length}
            </span>
          </button>
        </div>
      </div>

      <AdminDataTable
        title={viewMode === "upcoming" ? "Current & Upcoming Meetings" : "Past Meetings Archive"}
        description={
          viewMode === "upcoming"
            ? "Active, scheduled, and today's consultation sessions, technical reviews, and engineering syncs."
            : "Concluded, expired, and historical meeting records and previous consultations."
        }
        columns={columns}
        data={isLoading ? [] : displayedMeetings}
        searchPlaceholder={
          viewMode === "upcoming" ? "Search current and upcoming meetings..." : "Search past meetings..."
        }
        actionButton={
          <div className="flex items-center gap-2.5">
            {viewMode === "upcoming" ? (
              <button
                type="button"
                onClick={() => setViewMode("past")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors shadow-xs cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-amber-500" />
                <span>Past Meetings</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500 font-mono">
                  {pastMeetings.length}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setViewMode("upcoming")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-xs font-bold text-indigo-700 dark:text-indigo-300 transition-colors shadow-xs cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                <span>Upcoming & Current</span>
                <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-[10px] text-indigo-700 dark:text-indigo-300 font-mono">
                  {upcomingMeetings.length}
                </span>
              </button>
            )}

            <button
              onClick={() => openDrawer()}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-lg shadow-indigo-600/20 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Schedule Meeting
            </button>
          </div>
        }
      />

      <AnimatePresence>
        {isDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40"
              onClick={() => setIsDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 w-full max-w-md bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col"
            >
              <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {editingMeeting ? "Edit Meeting" : "Schedule Meeting"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {editingMeeting ? "Update consultation details" : "Schedule a new conference session"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Title
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Organizer Name
                      </label>
                      <input
                        required
                        type="text"
                        value={formData.organizerName}
                        onChange={(e) => setFormData({ ...formData, organizerName: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Organizer Email
                      </label>
                      <input
                        required
                        type="email"
                        value={formData.organizerEmail}
                        onChange={(e) => setFormData({ ...formData, organizerEmail: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Company
                    </label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Date
                      </label>
                      <input
                        required
                        type="date"
                        value={formData.meetingDate}
                        onChange={(e) => setFormData({ ...formData, meetingDate: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Time Slot
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="e.g. 10:00 AM - 11:00 AM"
                        value={formData.timeSlot}
                        onChange={(e) => setFormData({ ...formData, timeSlot: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Timezone
                      </label>
                      <input
                        required
                        type="text"
                        value={formData.timezone}
                        onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Status
                      </label>
                      <select
                        required
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Topic
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={formData.topic}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
                    />
                  </div>

                  {/* Invite Employees */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" /> Invite Employees
                      </span>
                      {formData.invitedEmployees.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                          {formData.invitedEmployees.length} selected
                        </span>
                      )}
                    </label>
                    <p className="text-[10px] text-slate-400">
                      Selected employees will receive an email invite and in-app calendar notification.
                    </p>
                    <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                      {(employees as any[]).length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No employees found. Add employees first.
                        </div>
                      ) : (
                        (employees as any[]).map((emp: any) => {
                          const uid = String(emp.userId?._id || emp.userId || emp._id);
                          const isSelected = formData.invitedEmployees.includes(uid);
                          return (
                            <button
                              key={emp._id}
                              type="button"
                              onClick={() => toggleEmployee(uid)}
                              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? "bg-indigo-50 dark:bg-indigo-950/50"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                              }`}
                            >
                              <div
                                className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? "bg-indigo-600 border-indigo-600"
                                    : "border-slate-300 dark:border-slate-600"
                                }`}
                              >
                                {isSelected && (
                                  <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-white fill-current">
                                    <path d="M10.28 1.28L3.989 8.575 1.695 6.28A1 1 0 00.28 7.695l3 3a1 1 0 001.414.013l7-8a1 1 0 00-1.414-1.428z" />
                                  </svg>
                                )}
                              </div>
                              <div>
                                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {emp.name}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {emp.designation || emp.role} · {emp.department}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Meeting Link
                      </label>
                      <button
                        type="button"
                        onClick={generateInstantRoom}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Generate Video Room</span>
                      </button>
                    </div>
                    <input
                      type="url"
                      placeholder="https://meet.jit.si/Softverra-..."
                      value={formData.meetingLink}
                      onChange={(e) => setFormData({ ...formData, meetingLink: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50 font-mono"
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createMeeting.isPending || updateMeeting.isPending}
                    className="px-6 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-600/20 transition-all disabled:opacity-50"
                  >
                    {createMeeting.isPending || updateMeeting.isPending
                      ? "Saving..."
                      : editingMeeting
                      ? "Save Changes"
                      : "Schedule Meeting"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Virtual Meeting Room Modal */}
      <MeetingRoomModal
        isOpen={isRoomOpen}
        onClose={() => setIsRoomOpen(false)}
        meeting={selectedMeetingForRoom}
      />
    </div>
  );
}
