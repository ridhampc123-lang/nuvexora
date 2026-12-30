import type { Metadata } from "next";
import { CareerAssistanceLanding } from "@/components/career-assistance/career-assistance-landing";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Career Assistance Program (₹299)",
  description:
    "Your Career. Your Potential. Our Guidance. Get personalized resume review, interview guidance, and skill-gap recommendations with Softverra Technologies for a one-time ₹299 fee.",
  path: "/career-assistance",
});

export default function CareerAssistancePage() {
  return <CareerAssistanceLanding />;
}
