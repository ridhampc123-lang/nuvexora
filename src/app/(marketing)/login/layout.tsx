import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Sign In");

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
