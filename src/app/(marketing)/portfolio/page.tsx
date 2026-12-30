import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { PortfolioSection, CTA } from "@/components/sections";

export const metadata: Metadata = buildPageMetadata({
  title: "Portfolio & Delivered Software Solutions",
  description:
    "Browse software platforms, web applications, AI systems, and enterprise solutions engineered by Softverra Technologies.",
  path: "/portfolio",
  keywords: [
    "Softverra Technologies portfolio",
    "software development projects India",
    "enterprise web applications",
  ],
});

export default function PortfolioPage() {
  return (
    <>
      <PortfolioSection headingAs="h1" />
      <CTA />
    </>
  );
}