import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Case Studies & Engineering Outcomes",
  description:
    "Explore real-world software engineering case studies, system architectures, and measurable business outcomes delivered by Softverra Technologies.",
  path: "/case-studies",
  keywords: [
    "software engineering case studies",
    "custom software results India",
    "AI and cloud case studies",
  ],
});

export default function CaseStudiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
