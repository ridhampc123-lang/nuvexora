import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Data Deletion Request",
  description:
    "Request deletion or anonymization of your personal data and uploaded documents stored by Softverra Technologies.",
  path: "/data-deletion",
});

export default function DataDeletionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
