import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { ContactSection, CTA } from "@/components/sections";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us — Software Development Inquiries",
  description:
    "Contact Softverra Technologies in Ahmedabad, Gujarat, India for custom software, web development, mobile apps, AI solutions, and cloud engineering inquiries.",
  path: "/contact",
  keywords: [
    "contact Softverra Technologies",
    "software development inquiry India",
    "IT company Ahmedabad contact",
  ],
});

export default function ContactPage() {
  return (
    <>
      <ContactSection headingAs="h1" />
      <CTA />
    </>
  );
}