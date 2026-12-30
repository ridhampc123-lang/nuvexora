import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/ui";
import { siteConfig } from "@/config/site";
import { buildPageMetadata } from "@/config/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Refund and Cancellation Policy",
  description:
    "Transparent refund, cancellation, and duplicate payment reconciliation policy for the Softverra Career Assistance Program (₹299).",
  path: "/refund-policy",
});

export default function RefundPolicyPage() {
  return (
    <Section className="py-16 sm:py-24">
      <Container className="max-w-3xl space-y-8">
        <div className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Policy & Transparency
          </p>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Refund and Cancellation Policy
          </h1>
          <p className="text-sm text-muted-foreground">
            Applicable to the Softverra Career Assistance Program · Effective December 2026
          </p>
        </div>

        <div className="space-y-6 text-sm sm:text-base leading-relaxed text-muted-foreground">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">1. What the ₹299 Registration Fee Covers</h2>
            <p>
              The one-time ₹299 INR fee covers initial administrative processing, candidate profile
              assessment, resume/profile review, identification of career challenges, one personalized
              guidance interaction, and initial improvement recommendations delivered by{" "}
              {siteConfig.name}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">2. Cancellation Before Review & Guidance</h2>
            <p>
              If you wish to cancel your registration before your profile review or guidance
              interaction has commenced, you may request a cancellation within 48 hours of payment
              by emailing{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="font-semibold text-blue-600 underline"
              >
                {siteConfig.contactEmail}
              </a>{" "}
              with your Registration Reference and Payment ID.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">3. Refund Eligibility & Timelines</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Before Service Delivery:</strong> Verified cancellation requests received
                before the resume review or guidance interaction begins are eligible for a full ₹299
                refund.
              </li>
              <li>
                <strong>Unfulfilled Interaction:</strong> If our team is unable to contact you or
                schedule your initial guidance interaction within 14 business days due to an
                internal delay, you are eligible for a full refund upon request.
              </li>
              <li>
                <strong>After Completion of Initial Review & Interaction:</strong> Once the resume
                review and personalized guidance interaction have been delivered, the initial
                registration fee is generally non-refundable, except in verified cases of billing
                errors or duplicate charges.
              </li>
              <li>
                <strong>Processing Timeline:</strong> Approved refunds are initiated back to your
                original payment method via Razorpay within 5–7 business days (bank settlement times
                may vary).
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">4. Duplicate Payment Resolution</h2>
            <p>
              If your account is accidentally debited more than once for the same Career Assistance
              registration, our system flags the duplicate capture automatically for reconciliation.
              You can also email{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="font-semibold text-blue-600 underline"
              >
                {siteConfig.contactEmail}
              </a>{" "}
              or call {siteConfig.contactPhone} with both Razorpay Payment IDs, and the duplicate
              charge will be refunded in full to the original payment source.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">5. Optional Extended Services</h2>
            <p>
              Any additional paid services, extended mentoring, or training are completely optional,
              separately disclosed with their own terms, and require your explicit agreement before
              any charge applies.
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-border flex flex-wrap gap-4 text-sm">
          <Link href="/career-assistance" className="font-semibold text-blue-600 hover:underline">
            ← Back to Career Assistance Program
          </Link>
          <Link href="/data-deletion" className="font-semibold text-muted-foreground hover:text-foreground">
            Data Deletion Request
          </Link>
        </div>
      </Container>
    </Section>
  );
}
