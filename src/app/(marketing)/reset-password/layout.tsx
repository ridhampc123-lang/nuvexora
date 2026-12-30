import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Reset Password");

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
