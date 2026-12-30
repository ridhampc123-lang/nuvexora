import React from "react";
import type { Metadata } from "next";
import { BusinessSidebar } from "@/components/business/business-sidebar";
import { BusinessHeader } from "@/components/business/business-header";
import { AuthGuard } from "@/components/auth/auth-guard";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Business Operations");

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard allowedRoles={["SUPER_ADMIN", "ADMIN"]} portalName="Business Operations Suite">
      <div className="flex h-screen w-full bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans text-slate-900 dark:text-slate-100 antialiased">
        <BusinessSidebar />
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          <BusinessHeader />
          <main className="flex-1 overflow-y-auto p-6 sm:p-8 bg-slate-50/70 dark:bg-slate-950/70" data-lenis-prevent>
            {children}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
