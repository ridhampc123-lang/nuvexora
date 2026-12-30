import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import {
  IndustriesSection,
  ProcessSection,
  CTA,
} from "@/components/sections";

export const metadata: Metadata = buildPageMetadata({
  title: "Industries We Serve — Enterprise & Domain Software",
  description:
    "Explore how Softverra Technologies builds tailored software, SaaS, CRM, ERP, and AI systems for fintech, healthcare, e-commerce, logistics, education, and B2B enterprises.",
  path: "/industries",
  keywords: [
    "enterprise software industries India",
    "fintech software development",
    "healthcare software solutions",
    "ecommerce development company",
  ],
});

export default function IndustriesPage() {
  return (
    <div className="pt-6 sm:pt-10">
      <IndustriesSection headingAs="h1" />
      <ProcessSection />
      <CTA />
    </div>
  );
}
