import type { Metadata } from "next";
import { createNoIndexMetadata } from "@/config/seo";

export const metadata: Metadata = createNoIndexMetadata("Activate Account");

export default function ActivateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
