"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { Clock, CheckCircle2, XCircle, AlertTriangle, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

export default function StudentAttendancePage() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState("");
  const [corrDate, setCorrDate] = useState("");
  const [corrStatus, setCorrStatus] = useState<"Present" | "Late" | "Excused">("Present");
  const [corrReason, setCorrReason] = useState("");
  const [corrRecordId, setCorrRecordId] = useState<string | undefined>(undefined);

  const { data, isLoading } = useQuery({
    queryKey: ["student-attendance", month],
    queryFn: () => studentApi.getAttendance(month || undefined),
  });

  const correctionMutation = useMutation({
    mutationFn: studentApi.submitCorrectionRequest,
    onSuccess: () => {
      toast.success("Correction request submitted!");
      setCorrDate("");
      setCorrReason("");
      setCorrRecordId(undefined);
      queryClient.invalidateQueries({ queryKey: ["student-attendance"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to submit request"),
  });

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    correctionMutation.mutate({
      attendanceRecordId: corrRecordId,
      date: corrDate,
      requestedStatus: corrStatus,
      reason: corrReason,
    });
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  const { summary, records = [], correctionRequests = [] } = data || {};

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Attendance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track your daily &amp; monthly attendance and submit correction requests if needed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Filter Month:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          {month && (
            <button
              onClick={() => setMonth("")}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Attendance %</div>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">
            {summary?.percentage ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {summary?.totalSessions ?? 0} total sessions
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Present</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {summary?.present ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Late</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{summary?.late ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Absent</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{summary?.absent ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Excused</div>
          <div className="text-2xl font-extrabold text-slate-600 dark:text-slate-300 mt-1">
            {summary?.excused ?? 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Records */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold mb-4">Daily Attendance Records</h2>
          {records.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No attendance records found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Session</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Remarks</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {records.map((r: any) => (
                    <tr key={r._id}>
                      <td className="py-3 pr-4 font-semibold">{r.date}</td>
                      <td className="py-3 pr-4">{r.sessionId?.title || "Regular Session"}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            r.status === "Present"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : r.status === "Absent"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                              : r.status === "Late"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-500">{r.remarks || "—"}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => {
                            setCorrRecordId(r._id);
                            setCorrDate(r.date);
                          }}
                          className="text-blue-600 hover:underline font-semibold"
                        >
                          Request Correction
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Correction Request Form & History */}
        <div className="space-y-6">
          <form
            onSubmit={handleRequestSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-sm font-bold">Request Attendance Correction</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Date</label>
              <input
                type="date"
                required
                value={corrDate}
                onChange={(e) => setCorrDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Requested Status</label>
              <select
                value={corrStatus}
                onChange={(e) => setCorrStatus(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Excused">Excused</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason</label>
              <textarea
                rows={3}
                required
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Explain why this attendance record should be updated..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={correctionMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Request</span>
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold">Correction Requests</h2>
            {correctionRequests.length === 0 ? (
              <p className="text-xs text-slate-400">No requests submitted yet.</p>
            ) : (
              correctionRequests.map((cr: any) => (
                <div
                  key={cr._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {cr.date} → {cr.requestedStatus}
                    </span>
                    <span className="uppercase text-[10px] text-blue-600">{cr.status}</span>
                  </div>
                  <p className="text-slate-500">{cr.reason}</p>
                  {cr.reviewNote && (
                    <p className="text-slate-700 dark:text-slate-300 font-medium">
                      Note: {cr.reviewNote}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
