import type { Metadata } from "next";
import { CareerAssistanceLanding } from "@/components/career-assistance/career-assistance-landing";

export const metadata: Metadata = {
  title: "Career Assistance Program (₹299) | Nuvexora Technologies",
  description:
    "Your Career. Your Potential. Our Guidance. Get personalized resume review, interview guidance, and skill-gap recommendations with Nuvexora Technologies for a one-time ₹299 fee.",
};

export default function CareerAssistancePage() {
  return <CareerAssistanceLanding />;
}
