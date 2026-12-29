"use client";

import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { Megaphone, Bell, CheckCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function StudentAnnouncementsPage() {
  const queryClient = useQueryClient();

  const { data: announcements = [], isLoading: annLoading } = useQuery({
    queryKey: ["student-announcements"],
    queryFn: studentApi.getAnnouncements,
  });

  const { data: notifications = [], isLoading: notifLoading } = useQuery({
    queryKey: ["student-notifications"],
    queryFn: studentApi.getNotifications,
  });

  const markAllMutation = useMutation({
    mutationFn: studentApi.markAllNotificationsRead,
    onSuccess: () => {
      toast.success("All notifications marked as read");
      queryClient.invalidateQueries({ queryKey: ["student-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: studentApi.markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-notifications"] });
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
  });

  if (annLoading || notifLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Announcements &amp; Notifications</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Stay updated on batch announcements, deadlines, evaluations, and schedule changes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Announcements */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-blue-600" />
            Announcements
          </h2>
          {announcements.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No announcements yet.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a: any) => (
                <div
                  key={a._id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{a.title}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {a.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {a.content}
                  </p>
                  <div className="text-[11px] text-slate-400">
                    Posted by {a.publishedByName} • {new Date(a.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              Notification Feed
            </h2>
            <button
              onClick={() => markAllMutation.mutate()}
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No notifications yet.</p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n: any) => (
                <div
                  key={n._id}
                  onClick={() => {
                    if (!n.isRead) markOneMutation.mutate(n._id);
                  }}
                  className={`p-3.5 rounded-xl border cursor-pointer ${
                    n.isRead
                      ? "bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800"
                      : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{n.title}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
