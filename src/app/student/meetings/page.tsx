"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { Video, Calendar, ExternalLink, FileText, PlayCircle, Loader2 } from "lucide-react";

export default function StudentMeetingsPage() {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const { data, isLoading } = useQuery({
    queryKey: ["student-meetings"],
    queryFn: studentApi.getMeetings,
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  const list = tab === "upcoming" ? data?.upcoming || [] : data?.past || [];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Online Meetings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Access scheduled live sessions, agendas, meeting notes, and recordings.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("upcoming")}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === "upcoming"
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            Upcoming ({data?.upcoming?.length || 0})
          </button>
          <button
            onClick={() => setTab("past")}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              tab === "past"
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            Past ({data?.past?.length || 0})
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
          No {tab} meetings found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {list.map((m: any) => (
            <div
              key={m._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold">
                    {m.platform}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">
                    {m.status}
                  </span>
                </div>

                <h2 className="text-base font-extrabold">{m.title}</h2>
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {new Date(m.startTime).toLocaleString()} ({m.timezone})
                  </span>
                </div>

                {m.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">{m.description}</p>
                )}

                {m.agenda && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                    <div className="font-bold text-slate-400 uppercase text-[10px] mb-1">
                      Agenda
                    </div>
                    <div className="whitespace-pre-wrap">{m.agenda}</div>
                  </div>
                )}

                {m.notes && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                    <div className="font-bold text-slate-400 uppercase text-[10px] mb-1 flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Meeting Notes
                    </div>
                    <div className="whitespace-pre-wrap">{m.notes}</div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {tab === "upcoming" && m.meetingUrl && (
                  <a
                    href={m.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Join Meeting</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {m.recordingUrl && (
                  <a
                    href={m.recordingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Watch Recording</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
