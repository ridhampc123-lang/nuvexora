import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/ui";
import { siteConfig } from "@/config/site";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "How Softverra Technologies collects, protects, stores, and processes personal information and candidate documents.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <Section className="py-16 sm:py-24">
      <Container className="max-w-3xl space-y-8">
        <div className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Privacy Policy
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Your data, handled responsibly.
          </h1>
          <p className="text-sm text-muted-foreground">
            {siteConfig.name} · Updated December 2026
          </p>
        </div>

        <div className="space-y-6 text-sm sm:text-base leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">1. Information We Collect</h2>
            <p>
              When you use our website, submit consultation inquiries, or register for the
              Softverra Career Assistance Program, we collect the information you explicitly provide:
              contact details (name, email, phone/WhatsApp, city/state), education and career
              history, skills, career challenges, optional profile links, uploaded resume/CV files,
              and consent timestamps.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">2. Payment Information Security</h2>
            <p>
              Online payments for the Career Assistance Program (₹299 INR) are processed through
              Razorpay. Softverra Technologies does not collect, store, or process your credit/debit
              card numbers, CVV, netbanking passwords, or UPI PINs on our servers. We store only
              Razorpay order IDs, payment IDs, amount, currency, and verification status for
              reconciliation and receipts.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">3. How We Use Candidate Information</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Reviewing your profile, skills, and uploaded resume/CV.</li>
              <li>Contacting you via email, phone, or WhatsApp regarding your registration.</li>
              <li>Preparing your initial career assessment and personalized guidance recommendations.</li>
              <li>Maintaining payment verification, tax/accounting records, and security audit logs.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">4. Resume Storage & Access Control</h2>
            <p>
              Uploaded resumes are stored in restricted private storage (never exposed on public
              permanent URLs) and are accessible only to authorized Softverra administrators or the
              mentor assigned to your registration.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">5. Data Retention & Deletion Rights</h2>
            <p>
              You may request deletion or anonymization of your personal profile and resume at any
              time via our{" "}
              <Link href="/data-deletion" className="font-semibold text-blue-600 underline">
                Data Deletion Request
              </Link>{" "}
              page or by contacting{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="font-semibold text-blue-600 underline"
              >
                {siteConfig.contactEmail}
              </a>
              . Statutory payment transaction records are retained as required by applicable law.
            </p>
          </section>
        </div>
      </Container>
    </Section>
  );
}
