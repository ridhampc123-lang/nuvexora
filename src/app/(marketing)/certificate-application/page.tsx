import type { Metadata } from "next";
import Link from "next/link";
import { Award, ShieldCheck } from "lucide-react";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Internship Certificates",
  description:
    "Softverra Technologies certificates are issued exclusively by administration upon verified internship completion.",
  path: "/certificate-application",
});

export default function CertificateApplicationPage() {
  return (
    <section className="py-20 px-4">
      <div className="max-w-xl mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center mx-auto">
          <Award className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Internship Completion Certificates
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Direct self-service certificate applications are disabled. Official certificates are
          generated and issued by Softverra administration only after you join an internship and
          complete your assigned duration.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/verify"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-5 py-2.5 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Verify Existing Certificate</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
