import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Certificate Verification Result");

export default function VerifyCertificateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
