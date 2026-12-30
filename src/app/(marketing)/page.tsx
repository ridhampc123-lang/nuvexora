import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { 
  Hero, 
  TrustedCompanies, 
  ServicesSection, 
  IndustriesSection, 
  TechnologiesSection, 
  WhyChooseUsSection, 
  PortfolioSection, 
  ProcessSection, 
  TestimonialsSection, 
  FAQSection, 
  BlogPreviewSection, 
  CTA 
} from "@/components/sections";

export const metadata: Metadata = buildPageMetadata({
  title: "Software Development & AI Solutions Company in India",
  description:
    "Softverra Technologies is a software development and IT solutions company in Ahmedabad, Gujarat, India building custom web apps, mobile apps, AI solutions, SaaS platforms, and cloud systems.",
  path: "/",
  keywords: [
    "software development company India",
    "software development company Ahmedabad",
    "custom software development company",
    "web development company India",
    "AI development company India",
    "IT company Gujarat",
  ],
});

export default function MarketingHomePage() {
  return (
    <>
      <Hero />
      {/* <TrustedCompanies /> */ }
      <ServicesSection />
      <IndustriesSection />
      <TechnologiesSection />
      <WhyChooseUsSection />
      <PortfolioSection />
      <ProcessSection />
      <TestimonialsSection />
      <FAQSection />
      <BlogPreviewSection />
      <CTA />
    </>
  );
}
