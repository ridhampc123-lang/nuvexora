import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/ui";
import { siteConfig } from "@/config/site";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms & Conditions",
  description:
    "Terms and Conditions governing website usage, client engagements, and the Softverra Career Assistance Program.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <Section className="py-16 sm:py-24">
      <Container className="max-w-3xl space-y-8">
        <div className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Terms & Conditions
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Clear terms for a transparent engagement.
          </h1>
          <p className="text-sm text-muted-foreground">
            {siteConfig.name} · Updated December 2026
          </p>
        </div>

        <div className="space-y-6 text-sm sm:text-base leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">1. Scope of Career Assistance Program</h2>
            <p>
              The Softverra Career Assistance Program (₹299 one-time registration & initial guidance
              fee) provides initial candidate assessment, resume/profile review, identification of
              career-related challenges, one personalized guidance interaction, and initial
              improvement recommendations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">2. No Guarantee of Employment</h2>
            <p>
              {siteConfig.name} provides structured career guidance and professional skill-gap
              recommendations. Participation in this program does <strong>not</strong> guarantee job
              placement, interview shortlisting, interview selection, or employment with Softverra
              Technologies or any third-party organization.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">3. Candidate Responsibilities</h2>
            <p>
              Candidates agree to provide accurate personal, educational, and professional
              information and upload genuine resumes/CVs that belong to them. Misleading or
              automated spam submissions may be rejected.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">4. Optional Extended Services</h2>
            <p>
              Any extended mentoring, training, or additional paid services are entirely optional,
              separately disclosed, and require explicit candidate agreement.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">5. Fees, Refunds & Contact</h2>
            <p>
              Fee cancellations, refunds, and duplicate payment reconciliations are governed by our{" "}
              <Link href="/refund-policy" className="font-semibold text-blue-600 underline">
                Refund and Cancellation Policy
              </Link>
              . For support, contact{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="font-semibold text-blue-600 underline"
              >
                {siteConfig.contactEmail}
              </a>{" "}
              or {siteConfig.contactPhone}.
            </p>
          </section>
        </div>
      </Container>
    </Section>
  );
}
