import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Careers & Open Engineering Roles",
  description:
    "Explore open software engineering, design, AI, and product roles at Softverra Technologies in Ahmedabad, Gujarat, and remote across India.",
  path: "/careers",
  keywords: [
    "Softverra Technologies careers",
    "software developer jobs Ahmedabad",
    "IT jobs Gujarat",
  ],
});

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
