import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Forgot Password");

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
