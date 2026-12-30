import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Certificate Application Status");

export default function CertificateStatusLayout({ children }: { children: React.ReactNode }) {
  return children;
}
