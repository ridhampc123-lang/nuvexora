const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "https://softverra.tech"
).replace(/\/$/, "");

export const siteConfig = {
  name: "Softverra Technologies",
  shortName: "Softverra",
  tagline: "Innovate. Build. Elevate.",
  description:
    "Custom software development, web & mobile apps, AI solutions, SaaS engineering, and cloud DevOps from Ahmedabad, Gujarat, India for global businesses.",
  url: appUrl,
  primaryDomain: "https://softverra.tech",
  locale: "en_IN",
  language: "en",
  contactEmail: "contact@softverra.tech",
  contactPhone: "+91 9213612847",
  address: "Ahmedabad, Gujarat, India",
  serviceArea: ["India", "Ahmedabad", "Gujarat", "Worldwide"],
  location: {
    city: "Ahmedabad",
    region: "Gujarat",
    country: "India",
    countryCode: "IN",
  },
} as const;
