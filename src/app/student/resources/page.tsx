"use client";

import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { BookOpen, Download, ExternalLink, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function StudentResourcesPage() {
  const queryClient = useQueryClient();
  const { data: resources = [], isLoading } = useQuery({
    queryKey: ["student-resources"],
    queryFn: studentApi.getResources,
  });

  const toggleMutation = useMutation({
    mutationFn: studentApi.toggleResourceComplete,
    onSuccess: (res) => {
      toast.success(res.isCompleted ? "Marked as completed" : "Marked as incomplete");
      queryClient.invalidateQueries({ queryKey: ["student-resources"] });
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
  });

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Learning Material</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Course notes, presentations, video tutorials, and project guidelines.
        </p>
      </div>

      {resources.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
          No learning resources have been published for your course or batch yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resources.map((r: any) => (
            <div
              key={r._id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 text-[10px] font-bold uppercase">
                    {r.type.replace("_", " ")}
                  </span>
                  <button
                    onClick={() => toggleMutation.mutate(r._id)}
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      r.isCompleted ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    {r.isCompleted ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Completed
                      </>
                    ) : (
                      <>
                        <Circle className="w-4 h-4" /> Mark Complete
                      </>
                    )}
                  </button>
                </div>

                <h2 className="text-base font-bold">{r.title}</h2>
                {r.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{r.description}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {r.file && (
                  <a
                    href={studentApi.getResourceDownloadUrl(r._id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                {r.externalUrl && (
                  <a
                    href={r.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Link</span>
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
