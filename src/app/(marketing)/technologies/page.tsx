import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { TechnologiesSection, CTA } from "@/components/sections";

export const metadata: Metadata = buildPageMetadata({
  title: "Technology Stack & Engineering Capabilities",
  description:
    "Discover the modern frameworks, cloud platforms, databases, and AI/ML tools Softverra Technologies uses to engineer fast, secure, scalable digital products.",
  path: "/technologies",
  keywords: [
    "Next.js development company India",
    "React Node.js TypeScript engineering",
    "cloud DevOps technologies",
    "AI ML development stack",
  ],
});

export default function TechnologiesPage() {
  return (
    <>
      <TechnologiesSection headingAs="h1" />
      <CTA />
    </>
  );
}