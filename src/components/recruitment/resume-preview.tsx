"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Maximize2,
  X,
} from "lucide-react";
import {
  downloadCandidateAttachment,
  fetchCandidateAttachmentBlob,
  getRecruitmentErrorMessage,
} from "@/lib/api/recruitment-api";

export interface PreviewableFileInfo {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes?: number;
}

const isPdfFile = (mime: string, name: string) =>
  mime.toLowerCase().includes("pdf") || name.toLowerCase().endsWith(".pdf");

const isImageFile = (mime: string, name: string) =>
  mime.toLowerCase().startsWith("image/") ||
  /\.(png|jpe?g|webp)$/i.test(name);

const isTextFile = (mime: string, name: string) =>
  mime.toLowerCase().startsWith("text/plain") || name.toLowerCase().endsWith(".txt");

interface ResumePreviewViewerProps {
  applicationId: string;
  file: PreviewableFileInfo;
  heightClassName?: string;
}

export function ResumePreviewViewer({
  applicationId,
  file,
  heightClassName = "h-[560px]",
}: ResumePreviewViewerProps) {
  const canPreviewInline =
    isPdfFile(file.mimeType, file.originalName) ||
    isImageFile(file.mimeType, file.originalName) ||
    isTextFile(file.mimeType, file.originalName);

  const [state, setState] = useState<{
    loadedKey: string | null;
    blobUrl: string | null;
    textContent: string | null;
    resolvedMime: string;
    error: string | null;
  }>({
    loadedKey: null,
    blobUrl: null,
    textContent: null,
    resolvedMime: file.mimeType,
    error: null,
  });

  const requestKey = `${applicationId}:${file.fileId}`;

  useEffect(() => {
    if (!canPreviewInline) return;
    let active = true;
    let createdUrl: string | null = null;

    fetchCandidateAttachmentBlob(applicationId, file.fileId, file.mimeType)
      .then(async ({ blob, mimeType }) => {
        if (!active) return;
        if (isTextFile(mimeType, file.originalName)) {
          const text = await blob.text();
          if (!active) return;
          setState({
            loadedKey: requestKey,
            blobUrl: null,
            textContent: text,
            resolvedMime: mimeType,
            error: null,
          });
        } else {
          createdUrl = URL.createObjectURL(blob);
          setState({
            loadedKey: requestKey,
            blobUrl: createdUrl,
            textContent: null,
            resolvedMime: mimeType,
            error: null,
          });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setState({
          loadedKey: requestKey,
          blobUrl: null,
          textContent: null,
          resolvedMime: file.mimeType,
          error: getRecruitmentErrorMessage(err, "Unable to load document preview."),
        });
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [applicationId, file.fileId, file.mimeType, file.originalName, canPreviewInline, requestKey]);

  const loading = canPreviewInline && state.loadedKey !== requestKey;

  if (!canPreviewInline) {
    return (
      <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-3">
        <FileText className="w-10 h-10 text-slate-400 mx-auto" />
        <div className="space-y-1">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Inline Browser Preview Unavailable for This Format
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Browsers cannot natively render <strong>{file.originalName}</strong> inline (Word `.doc`/`.docx` files require local viewer software). PDF, PNG, JPG, WEBP, and TXT files preview inline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadCandidateAttachment(applicationId, file.fileId, file.originalName)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download {file.originalName}</span>
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={`${heightClassName} rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-500`}
      >
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-2" />
        <span className="text-xs font-semibold">Loading secure document preview...</span>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-center space-y-2 text-rose-700 dark:text-rose-300">
        <AlertCircle className="w-8 h-8 mx-auto" />
        <div className="text-xs font-bold">{state.error}</div>
      </div>
    );
  }

  if (isTextFile(state.resolvedMime, file.originalName) && state.textContent !== null) {
    return (
      <div
        className={`${heightClassName} rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 overflow-auto`}
      >
        <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
          {state.textContent}
        </pre>
      </div>
    );
  }

  if (isImageFile(state.resolvedMime, file.originalName) && state.blobUrl) {
    return (
      <div
        className={`${heightClassName} rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center p-4 overflow-auto`}
      >
        <Image
          src={state.blobUrl}
          alt={file.originalName}
          width={900}
          height={1200}
          unoptimized
          className="max-h-full w-auto object-contain rounded-lg shadow-sm"
        />
      </div>
    );
  }

  if (state.blobUrl) {
    return (
      <div
        className={`${heightClassName} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950`}
      >
        <iframe
          src={state.blobUrl}
          title={`Preview of ${file.originalName}`}
          className="w-full h-full border-0 bg-white"
        />
      </div>
    );
  }

  return null;
}

export function ResumePreviewModal({
  isOpen,
  onClose,
  applicationId,
  candidateName,
  file,
}: {
  isOpen: boolean;
  onClose: () => void;
  applicationId: string;
  candidateName: string;
  file: PreviewableFileInfo | null;
}) {
  if (!isOpen || !file) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              Resume Preview — {candidateName}
            </h3>
            <p className="text-xs text-slate-500 truncate">
              {file.originalName}
              {file.sizeBytes ? ` • ${(file.sizeBytes / 1024).toFixed(1)} KB` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadCandidateAttachment(applicationId, file.fileId, file.originalName)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 flex-1 overflow-y-auto" data-lenis-prevent>
          <ResumePreviewViewer
            applicationId={applicationId}
            file={file}
            heightClassName="h-[72vh]"
          />
        </div>
      </div>
    </div>
  );
}

export function ExpandPreviewButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
    >
      <Maximize2 className="w-3.5 h-3.5" />
      <span>Full View</span>
    </button>
  );
}
