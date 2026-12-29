"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import {
  AdminOfferLettersPanel,
  ShareableLinksPanel,
} from "@/components/certificates/admin-internship-and-direct-cert";

export default function AdminOfferLettersPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <FileText className="w-6 h-6 text-blue-600" />
          Internship Offer Letters &amp; Enrollment Management
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Share the direct registration link, manage joined interns, configure courses/durations/slots, and issue completion certificates.
        </p>
      </div>

      <ShareableLinksPanel />

      <AdminOfferLettersPanel
        onIssueCertificateFromOffer={(offer) => {
          router.push(`/admin/certificates?offerId=${encodeURIComponent(offer._id)}`);
        }}
      />
    </div>
  );
}
