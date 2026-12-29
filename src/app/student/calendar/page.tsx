"use client";

import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

export default function StudentCalendarPage() {
  const [view, setView] = useState<"month" | "agenda">("month");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["student-calendar"],
    queryFn: studentApi.getCalendar,
  });

  const daysInMonth = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr?: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [currentMonth]);

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Student Calendar</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Assignment deadlines, live meetings, attendance sessions, and announcements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setView("month")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              view === "month"
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setView("agenda")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              view === "agenda"
                ? "bg-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            Agenda
          </button>
        </div>
      </div>

      {view === "month" ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">
              {currentMonth.toLocaleString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                  )
                }
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                  )
                }
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase text-slate-400">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {daysInMonth.map((cell, idx) => {
              const dayEvents = cell.dateStr
                ? events.filter((e: any) => e.date.slice(0, 10) === cell.dateStr)
                : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[92px] p-2 rounded-xl border text-xs ${
                    cell.day
                      ? "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800"
                      : "border-transparent"
                  }`}
                >
                  {cell.day && (
                    <>
                      <div className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {cell.day}
                      </div>
                      <div className="space-y-1">
                        {dayEvents.slice(0, 3).map((ev: any) => (
                          <div
                            key={ev.id}
                            title={ev.title}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${
                              ev.type === "deadline"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                : ev.type === "meeting"
                                ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                : ev.type === "session"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            }`}
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          {events.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No calendar events found.</p>
          ) : (
            events.map((ev: any) => (
              <div
                key={ev.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold">{ev.title}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(ev.date).toLocaleString()}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-200 dark:bg-slate-700">
                  {ev.type}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
