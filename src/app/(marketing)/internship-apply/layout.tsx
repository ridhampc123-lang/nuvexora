import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Internship Application");

export default function InternshipApplyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
