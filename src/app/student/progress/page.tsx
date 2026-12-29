"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { TrendingUp, CheckCircle2, Circle, Award, Loader2 } from "lucide-react";

export default function StudentProgressPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["student-progress"],
    queryFn: studentApi.getProgress,
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  const { progress, course, completedMilestones = [], feedbacks = [] } = data || {};

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Progress &amp; Evaluation</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Real-time course progress calculated from approved assignments, milestones, and attendance.
        </p>
      </div>

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Overall Progress</div>
          <div className="text-3xl font-extrabold text-blue-600 mt-1">
            {progress?.overallProgressPercent ?? 0}%
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 mt-3 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${progress?.overallProgressPercent ?? 0}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Tasks Approved</div>
          <div className="text-2xl font-extrabold mt-1">
            {progress?.tasks?.approved ?? 0} / {progress?.tasks?.total ?? 0}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Avg Marks:{" "}
            {progress?.tasks?.averageMarksPercent !== null &&
            progress?.tasks?.averageMarksPercent !== undefined
              ? `${progress.tasks.averageMarksPercent}%`
              : "N/A"}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Attendance</div>
          <div className="text-2xl font-extrabold mt-1">
            {progress?.attendance?.percentage ?? 0}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {progress?.attendance?.present ?? 0} present • {progress?.attendance?.late ?? 0} late
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-500">Learning Materials</div>
          <div className="text-2xl font-extrabold mt-1">
            {progress?.resources?.completed ?? 0} / {progress?.resources?.total ?? 0}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {progress?.resources?.percentage ?? 0}% completed
          </div>
        </div>
      </div>

      {/* Mentor Evaluation Remarks */}
      {progress?.evaluation && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-600" />
            Mentor Evaluation Summary
          </h2>
          {progress.evaluation.performanceRemarks && (
            <p className="text-sm text-slate-700 dark:text-slate-300">
              <strong>Performance Remarks:</strong> {progress.evaluation.performanceRemarks}
            </p>
          )}
          {progress.evaluation.improvementSuggestions && (
            <p className="text-sm text-amber-700 dark:text-amber-300">
              <strong>Improvement Suggestions:</strong> {progress.evaluation.improvementSuggestions}
            </p>
          )}
        </div>
      )}

      {/* Course Milestones */}
      {course?.milestones?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold">Course Milestones ({course.title})</h2>
          <div className="space-y-2.5">
            {course.milestones.map((m: any) => {
              const done = completedMilestones.includes(m.key);
              return (
                <div
                  key={m.key}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 flex items-center gap-3"
                >
                  {done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-bold">{m.title}</div>
                    {m.description && <div className="text-xs text-slate-500">{m.description}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Task Feedback History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-bold">Assignment Evaluations &amp; Marks</h2>
        {feedbacks.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No task feedback recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {feedbacks.map((fb: any) => (
              <div
                key={fb._id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{fb.taskId?.title || "Task"}</span>
                  {typeof fb.marks === "number" && (
                    <span className="text-xs font-extrabold text-blue-600">
                      {fb.marks} / {fb.maxMarks}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{fb.remarks}</p>
                {fb.improvementSuggestions && (
                  <p className="text-xs text-amber-600 mt-1">
                    Suggestion: {fb.improvementSuggestions}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
