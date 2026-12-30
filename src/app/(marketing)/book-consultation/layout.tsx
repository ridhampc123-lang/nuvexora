import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Book a Technical Consultation",
  description:
    "Schedule a discovery call with Softverra Technologies to discuss custom software, web apps, mobile apps, AI automation, or SaaS product architecture.",
  path: "/book-consultation",
  keywords: [
    "book software consultation",
    "free technical consultation India",
    "custom software estimate Ahmedabad",
  ],
});

export default function BookConsultationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
