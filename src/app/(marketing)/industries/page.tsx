import {
  IndustriesSection,
  ProcessSection,
  CTA,
} from "@/components/sections";

export default function IndustriesPage() {
  return (
    <div className="pt-6 sm:pt-10">
      <IndustriesSection />
      <ProcessSection />
      <CTA />
    </div>
  );
}
