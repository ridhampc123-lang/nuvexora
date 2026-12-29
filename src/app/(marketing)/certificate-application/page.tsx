import type { Metadata } from "next";
import { CertificateApplicationPortal } from "@/components/certificates/certificate-application-portal";

export const metadata: Metadata = {
  title: "Certificate Application & Instant Issuance | Nuvexora Technologies",
  description:
    "Apply for official Nuvexora Technologies training, course completion, workshop, assessment, and verified internship certificates with instant PDF generation and QR verification.",
};

export default function CertificateApplicationPage() {
  return <CertificateApplicationPortal />;
}
