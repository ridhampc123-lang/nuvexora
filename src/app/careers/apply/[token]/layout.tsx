import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Job Application");

export default function CareersApplyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
