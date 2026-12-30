"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Container, Section } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { siteConfig } from "@/config/site";
import {
  getCareerAssistanceErrorMessage,
  submitCareerAssistanceDataDeletionRequest,
} from "@/lib/api/career-assistance-api";
import { CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

export default function DataDeletionPage() {
  const [registrationReference, setRegistrationReference] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registrationReference.trim() || !email.trim() || reason.trim().length < 5) {
      toast.error("Please enter your registration reference, email, and a brief reason.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCareerAssistanceDataDeletionRequest({
        registrationReference: registrationReference.trim(),
        email: email.trim(),
        reason: reason.trim(),
      });
      setSubmittedMsg(
        res?.message ||
          "Your data deletion request has been logged for review by our privacy team."
      );
      toast.success("Data deletion request submitted.");
    } catch (err) {
      toast.error(getCareerAssistanceErrorMessage(err, "Unable to submit request."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Section className="py-16 sm:py-24">
      <Container className="max-w-2xl space-y-8">
        <div className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Privacy & Data Rights
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Data Deletion Request
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Candidates registered under the Softverra Career Assistance Program can request deletion
            or anonymization of their personal profile and uploaded resume. Note that statutory
            payment/tax transaction references are retained as required by Indian accounting laws.
          </p>
        </div>

        {submittedMsg ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-900 p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400 font-bold">
              <CheckCircle2 className="w-5 h-5" />
              <span>Request Logged</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {submittedMsg}
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-5 shadow-xs"
          >
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                Registration Reference *
              </label>
              <Input
                value={registrationReference}
                onChange={(e) => setRegistrationReference(e.target.value)}
                placeholder="e.g. NX-CAP-20261215-A1B2C3"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                Registered Email Address *
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                Reason / Details *
              </label>
              <Textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Please confirm whether you want your resume and personal profile deleted/anonymized."
                required
              />
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-border p-3.5 flex items-start gap-2.5 text-xs text-muted-foreground">
              <ShieldAlert className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                You can also email{" "}
                <a href={`mailto:${siteConfig.contactEmail}`} className="text-blue-600 underline">
                  {siteConfig.contactEmail}
                </a>{" "}
                from your registered email address for verification.
              </span>
            </div>

            <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting Request...
                </>
              ) : (
                "Submit Data Deletion Request"
              )}
            </Button>
          </form>
        )}

        <div className="pt-2 flex flex-wrap gap-4 text-sm">
          <Link href="/career-assistance" className="font-semibold text-blue-600 hover:underline">
            ← Back to Career Assistance Program
          </Link>
          <Link href="/privacy-policy" className="font-semibold text-muted-foreground hover:text-foreground">
            Privacy Policy
          </Link>
        </div>
      </Container>
    </Section>
  );
}
