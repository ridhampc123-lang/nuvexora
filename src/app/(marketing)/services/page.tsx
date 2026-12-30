import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { ServicesHero } from "@/components/sections/services/services-hero";
import { ServicesCategories } from "@/components/sections/services/services-categories";
import { DetailedServicesOverview } from "@/components/sections/services/detailed-services-overview";
import { TechStackShowcase } from "@/components/sections/services/tech-stack-showcase";
import { DevelopmentProcessTimeline } from "@/components/sections/services/development-process-timeline";
import { WhyChooseSoftverra } from "@/components/sections/services/why-choose-softverra";
import { IndustriesGrid } from "@/components/sections/services/industries-grid";
import { ServiceCaseStudies } from "@/components/sections/services/service-case-studies";
import { ServicesFAQ } from "@/components/sections/services/services-faq";
import { TestimonialsSection } from "@/components/sections/testimonials";
import { CTA } from "@/components/sections/cta";

export const metadata: Metadata = buildPageMetadata({
  title: "IT & Software Development Services",
  description:
    "Explore Softverra Technologies' full spectrum of services: Web Development, Mobile Apps, AI Solutions, SaaS Development, Cloud & DevOps, UI/UX Design, CRM, ERP, E-Commerce, and Business Automation.",
  path: "/services",
  keywords: [
    "custom software development company",
    "web development company India",
    "mobile app development company",
    "AI development company India",
    "SaaS development company",
    "cloud and DevOps services",
    "UI UX design services",
    "CRM ERP development services",
  ],
});

export default function ServicesPage() {
  const jsonLdSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Softverra Technologies Enterprise Services",
    "description": "Full-spectrum digital product delivery including Web, Mobile, AI, Cloud, SaaS, UI/UX, and Enterprise Systems.",
    "url": "https://softverra.tech/services",
    "itemListElement": [
      { "@type": "SiteNavigationElement", "position": 1, "name": "Web Development", "url": "https://softverra.tech/services/web-development" },
      { "@type": "SiteNavigationElement", "position": 2, "name": "Mobile App Development", "url": "https://softverra.tech/services/mobile-development" },
      { "@type": "SiteNavigationElement", "position": 3, "name": "AI Solutions & Neural Engineering", "url": "https://softverra.tech/services/ai-solutions" },
      { "@type": "SiteNavigationElement", "position": 4, "name": "SaaS Product Development", "url": "https://softverra.tech/services/saas-development" },
      { "@type": "SiteNavigationElement", "position": 5, "name": "Enterprise Software Modernization", "url": "https://softverra.tech/services/enterprise-software" },
      { "@type": "SiteNavigationElement", "position": 6, "name": "Cloud Architecture & DevOps", "url": "https://softverra.tech/services/cloud-devops" },
      { "@type": "SiteNavigationElement", "position": 7, "name": "UI/UX Design & Design Systems", "url": "https://softverra.tech/services/ui-ux" },
      { "@type": "SiteNavigationElement", "position": 8, "name": "Digital Marketing & Growth", "url": "https://softverra.tech/services/digital-marketing" }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }}
      />
      {/* 1. Hero */}
      <ServicesHero />

      {/* 2. Service Categories */}
      <ServicesCategories />

      {/* 3. Detailed Services Overview */}
      <DetailedServicesOverview />

      {/* 4. Technology Stack */}
      <TechStackShowcase />

      {/* 5. Development Process */}
      <DevelopmentProcessTimeline />

      {/* 6. Why Choose Softverra */}
      <WhyChooseSoftverra />

      {/* 7. Industries We Serve */}
      <IndustriesGrid />

      {/* 8. Case Studies */}
      <ServiceCaseStudies />

      {/* 9. Frequently Asked Questions */}
      <ServicesFAQ />

      {/* 11. Testimonials */}
      <TestimonialsSection />

      {/* 12. Final CTA */}
      <CTA />
    </>
  );
}