"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { studentApi } from "@/lib/api/student-api";
import { LifeBuoy, Plus, Send, Loader2, Paperclip } from "lucide-react";
import { toast } from "sonner";

export default function StudentSupportPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Academic");
  const [priority, setPriority] = useState("medium");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState<FileList | null>(null);

  const [replyText, setReplyText] = useState("");

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["student-tickets"],
    queryFn: studentApi.getTickets,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["student-ticket-detail", selectedId],
    queryFn: () => studentApi.getTicketDetail(selectedId!),
    enabled: !!selectedId,
  });

  const createMutation = useMutation({
    mutationFn: studentApi.createTicket,
    onSuccess: (created) => {
      toast.success("Support ticket created");
      setShowCreate(false);
      setSubject("");
      setDescription("");
      setAttachments(null);
      setSelectedId(created._id);
      queryClient.invalidateQueries({ queryKey: ["student-tickets"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create ticket"),
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, fd }: { id: string; fd: FormData }) => studentApi.replyTicket(id, fd),
    onSuccess: () => {
      setReplyText("");
      queryClient.invalidateQueries({ queryKey: ["student-ticket-detail", selectedId] });
      queryClient.invalidateQueries({ queryKey: ["student-tickets"] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to send reply"),
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("subject", subject);
    fd.append("category", category);
    fd.append("priority", priority);
    fd.append("description", description);
    if (attachments) {
      Array.from(attachments).forEach((f) => fd.append("attachments", f));
    }
    createMutation.mutate(fd);
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    const fd = new FormData();
    fd.append("message", replyText);
    replyMutation.mutate({ id: selectedId, fd });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Student Support</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Raise support tickets for academic, technical, attendance, or certificate queries.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>New Ticket</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold">Create Support Ticket</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="sm:col-span-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="Academic">Academic</option>
              <option value="Technical">Technical</option>
              <option value="Attendance">Attendance</option>
              <option value="Assignments">Assignments</option>
              <option value="Certificates">Certificates</option>
              <option value="Account">Account</option>
              <option value="Other">Other</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <textarea
            rows={3}
            required
            placeholder="Describe your issue in detail..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              multiple
              onChange={(e) => setAttachments(e.target.files)}
              className="text-xs text-slate-500"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Submit Ticket
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {isLoading ? (
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
          ) : tickets.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              No support tickets yet.
            </div>
          ) : (
            tickets.map((t: any) => (
              <button
                key={t._id}
                onClick={() => setSelectedId(t._id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selectedId === t._id
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-500"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-400">{t.ticketNumber}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                    {t.status}
                  </span>
                </div>
                <div className="text-sm font-bold mt-1">{t.subject}</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {t.category} • {t.priority}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {!selectedId ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-xs text-slate-400">
              Select a ticket to view the conversation.
            </div>
          ) : detailLoading || !detail ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="text-xs font-mono text-slate-400">
                  {detail.ticket.ticketNumber} • {detail.ticket.status}
                </div>
                <h2 className="text-lg font-extrabold mt-0.5">{detail.ticket.subject}</h2>
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {detail.messages.map((m: any) => (
                  <div
                    key={m._id}
                    className={`p-3.5 rounded-xl text-xs ${
                      m.senderRole === "STUDENT"
                        ? "bg-blue-50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800 ml-6"
                        : "bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 mr-6"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold mb-1">
                      <span>
                        {m.senderName} ({m.senderRole})
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(m.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.message}</p>
                    {m.attachments?.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {m.attachments.map((att: any) => (
                          <a
                            key={att.fileId}
                            href={studentApi.getTicketAttachmentUrl(detail.ticket._id, att.fileId)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border text-[10px]"
                          >
                            <Paperclip className="w-3 h-3" /> {att.originalName}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {detail.ticket.status !== "Closed" && (
                <form onSubmit={handleReply} className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={replyMutation.isPending}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
