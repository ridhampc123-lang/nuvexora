import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "About Softverra Technologies — Software Engineering Studio in India",
  description:
    "Learn about Softverra Technologies, a software development and IT solutions company in Ahmedabad, Gujarat, India delivering web, mobile, AI, SaaS, and cloud systems.",
  path: "/about",
  keywords: [
    "about Softverra Technologies",
    "software company Ahmedabad",
    "IT company Gujarat",
    "software development company India",
  ],
});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
