"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedCertificateSystem = seedCertificateSystem;
const certificate_category_model_js_1 = require("../models/certificate-category.model.js");
const certificate_service_model_js_1 = require("../models/certificate-service.model.js");
const certificate_template_model_js_1 = require("../models/certificate-template.model.js");
const certificate_terms_version_model_js_1 = require("../models/certificate-terms-version.model.js");
async function seedCertificateSystem() {
    // 1. Seed default Terms & Conditions if none exist
    let defaultTerms = await certificate_terms_version_model_js_1.CertificateTermsVersion.findOne({ isActive: true });
    if (!defaultTerms) {
        defaultTerms = await certificate_terms_version_model_js_1.CertificateTermsVersion.create({
            version: "v1.0.0",
            title: "Nuvexora Certificate Issuance & Verification Terms",
            content: "1. Authenticity: All information submitted must be accurate and verifiable. Nuvexora Technologies does not issue false claims of employment, internship, or experience.\n" +
                "2. Verification: Every issued certificate carries a unique ID and QR code publicly verifiable at nuvexora.com/verify.\n" +
                "3. Revocation: Nuvexora Technologies reserves the right to revoke any certificate found to be obtained through misrepresentation or fraud.\n" +
                "4. Fees & Refunds: Certificate processing and issuance fees are non-refundable once the certificate PDF has been generated and issued, except in verified duplicate payment cases.",
            isActive: true,
        });
    }
    // 2. Seed default Templates if none exist
    let defaultTemplate = await certificate_template_model_js_1.CertificateTemplate.findOne({ isDefault: true });
    if (!defaultTemplate) {
        defaultTemplate = await certificate_template_model_js_1.CertificateTemplate.create({
            name: "Nuvexora Corporate Classic",
            slug: "nuvexora-corporate-classic",
            layoutType: "classic_corporate",
            primaryColor: "#0F172A",
            accentColor: "#1D4ED8",
            organizationName: "Nuvexora Technologies",
            headerTitle: "CERTIFICATE",
            subtitle: "OF COMPLETION & ACHIEVEMENT",
            bodyTemplate: "This is to certify that {{recipientName}} has successfully completed {{courseName}} ({{durationLabel}}) under Nuvexora Technologies.",
            footerText: "Verify authenticity at nuvexora.com/verify using the certificate ID or QR code.",
            signatoryName: "Director of Engineering & Training",
            signatoryTitle: "Nuvexora Technologies",
            showDuration: true,
            showQrCode: true,
            isDefault: true,
            isActive: true,
        });
    }
    // 3. Seed default Categories if none exist
    const existingCategories = await certificate_category_model_js_1.CertificateCategory.countDocuments({});
    if (existingCategories === 0) {
        const categoriesData = [
            {
                name: "Training Certificate",
                slug: "training-certificate",
                code: "TRN",
                description: "Issued upon completing hands-on technical or professional training modules.",
                issuanceBasis: "Completion of structured Nuvexora technical training curriculum.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "BookOpen",
                displayOrder: 1,
            },
            {
                name: "Course Completion Certificate",
                slug: "course-completion-certificate",
                code: "CRS",
                description: "Awarded for completing full-length software engineering, cloud, or AI courses.",
                issuanceBasis: "Completion of all course modules and practical exercises.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "GraduationCap",
                displayOrder: 2,
            },
            {
                name: "Participation Certificate",
                slug: "participation-certificate",
                code: "PRT",
                description: "Recognizes active participation in hackathons, bootcamps, and tech summits.",
                issuanceBasis: "Verified attendance and participation in Nuvexora events.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "Users",
                displayOrder: 3,
            },
            {
                name: "Assessment Certificate",
                slug: "assessment-certificate",
                code: "ASM",
                description: "Certifies passing a technical skill assessment or coding evaluation.",
                issuanceBasis: "Meeting or exceeding the qualifying score in Nuvexora skill assessments.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "CheckCircle2",
                displayOrder: 4,
            },
            {
                name: "Achievement Certificate",
                slug: "achievement-certificate",
                code: "ACH",
                description: "Recognizes top performers, project excellence, and merit awards.",
                issuanceBasis: "Demonstrated excellence in project delivery or competition rankings.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "Trophy",
                displayOrder: 5,
            },
            {
                name: "Workshop Certificate",
                slug: "workshop-certificate",
                code: "WRK",
                description: "Issued for attending intensive live technical workshops.",
                issuanceBasis: "Participation in Nuvexora instructor-led workshops.",
                requiresEligibilityVerification: false,
                allowsInstantIssuance: true,
                defaultTemplateId: defaultTemplate._id,
                icon: "Wrench",
                displayOrder: 6,
            },
            {
                name: "Internship Completion Certificate",
                slug: "internship-completion-certificate",
                code: "INT",
                description: "Exclusively for verified Nuvexora internship completions. Subject to administrative verification.",
                issuanceBasis: "Verified internship tenure, mentor evaluation, and project submission at Nuvexora Technologies.",
                requiresEligibilityVerification: true,
                allowsInstantIssuance: false,
                defaultTemplateId: defaultTemplate._id,
                icon: "Briefcase",
                displayOrder: 7,
            },
        ];
        const createdCategories = await certificate_category_model_js_1.CertificateCategory.insertMany(categoriesData);
        const catByCode = new Map(createdCategories.map((c) => [c.code, c._id]));
        // 4. Seed default Services
        await certificate_service_model_js_1.CertificateService.insertMany([
            {
                categoryId: catByCode.get("CRS"),
                title: "Full-Stack Web Engineering Program",
                slug: "full-stack-web-engineering",
                code: "FSWE-01",
                courseName: "Full-Stack Web Engineering (Next.js, Node.js & TypeScript)",
                description: "Comprehensive certification covering modern frontend architecture, REST APIs, database modeling, and cloud deployment.",
                durations: [
                    { label: "4 Weeks", days: 28, priceInr: 299, pricePaise: 29900, isActive: true },
                    { label: "8 Weeks", days: 56, priceInr: 499, pricePaise: 49900, isActive: true },
                    { label: "12 Weeks", days: 84, priceInr: 699, pricePaise: 69900, isActive: true },
                ],
                basePricePaise: 0,
                formatPricing: { digitalPaise: 0, hardCopyPaise: 25000 },
                requiredFields: [
                    {
                        key: "batchCode",
                        label: "Batch / Cohort Code (Optional)",
                        type: "text",
                        required: false,
                        placeholder: "e.g., NUV-2026-B1",
                    },
                    {
                        key: "projectUrl",
                        label: "Capstone / GitHub Repository URL (Optional)",
                        type: "url",
                        required: false,
                        placeholder: "https://github.com/username/project",
                    },
                ],
                requiredDocuments: [],
                eligibilityRequirements: "Completion of program modules and capstone project.",
                templateId: defaultTemplate._id,
                termsVersionId: defaultTerms._id,
                numberingPrefix: "NUV-CERT",
                instantIssuance: true,
                requiresDates: false,
                requiresAchievementDetails: true,
                isActive: true,
            },
            {
                categoryId: catByCode.get("TRN"),
                title: "AI & Cloud Automation Training",
                slug: "ai-cloud-automation-training",
                code: "AICA-01",
                courseName: "Applied AI & Cloud Automation Training",
                description: "Practical certification in LLM workflows, cloud infrastructure, and production automation pipelines.",
                durations: [
                    { label: "2 Weeks", days: 14, priceInr: 199, pricePaise: 19900, isActive: true },
                    { label: "6 Weeks", days: 42, priceInr: 399, pricePaise: 39900, isActive: true },
                ],
                basePricePaise: 0,
                formatPricing: { digitalPaise: 0, hardCopyPaise: 25000 },
                requiredFields: [],
                requiredDocuments: [],
                eligibilityRequirements: "Active participation in training labs.",
                templateId: defaultTemplate._id,
                termsVersionId: defaultTerms._id,
                numberingPrefix: "NUV-TRN",
                instantIssuance: true,
                requiresDates: false,
                requiresAchievementDetails: true,
                isActive: true,
            },
            {
                categoryId: catByCode.get("WRK"),
                title: "Enterprise System Design Workshop",
                slug: "enterprise-system-design-workshop",
                code: "ESDW-01",
                courseName: "Enterprise System Design & Security Workshop",
                description: "Intensive workshop certification on scalable distributed systems, API security, and payment architecture.",
                durations: [
                    { label: "1 Day Intensive", days: 1, priceInr: 149, pricePaise: 14900, isActive: true },
                    { label: "3 Days Bootcamp", days: 3, priceInr: 249, pricePaise: 24900, isActive: true },
                ],
                basePricePaise: 0,
                formatPricing: { digitalPaise: 0, hardCopyPaise: 25000 },
                requiredFields: [],
                requiredDocuments: [],
                eligibilityRequirements: "Workshop attendance.",
                templateId: defaultTemplate._id,
                termsVersionId: defaultTerms._id,
                numberingPrefix: "NUV-WRK",
                instantIssuance: true,
                requiresDates: true,
                requiresAchievementDetails: false,
                isActive: true,
            },
            {
                categoryId: catByCode.get("INT"),
                title: "Verified Software Engineering Internship",
                slug: "verified-software-engineering-internship",
                code: "INT-SWE-01",
                courseName: "Software Engineering Internship at Nuvexora Technologies",
                description: "Official internship completion certificate issued strictly after mentor and HR verification of completed tenure.",
                durations: [
                    { label: "1 Month", days: 30, priceInr: 299, pricePaise: 29900, isActive: true },
                    { label: "3 Months", days: 90, priceInr: 499, pricePaise: 49900, isActive: true },
                    { label: "6 Months", days: 180, priceInr: 699, pricePaise: 69900, isActive: true },
                ],
                basePricePaise: 0,
                formatPricing: { digitalPaise: 0, hardCopyPaise: 25000 },
                requiredFields: [
                    {
                        key: "internId",
                        label: "Nuvexora Intern ID",
                        type: "text",
                        required: true,
                        placeholder: "e.g., NUV-INT-2026-042",
                    },
                    {
                        key: "mentorName",
                        label: "Reporting Mentor Name",
                        type: "text",
                        required: true,
                        placeholder: "Mentor full name",
                    },
                ],
                requiredDocuments: [
                    {
                        key: "internshipProof",
                        label: "Offer Letter / Completion Approval PDF",
                        required: true,
                        maxSizeMb: 5,
                        allowedExtensions: [".pdf", ".png", ".jpg", ".jpeg"],
                    },
                ],
                eligibilityRequirements: "Exclusively for verified Nuvexora interns. Requires admin verification before issuance.",
                templateId: defaultTemplate._id,
                termsVersionId: defaultTerms._id,
                numberingPrefix: "NUV-INT",
                instantIssuance: false,
                requiresDates: true,
                requiresAchievementDetails: true,
                isActive: true,
            },
        ]);
    }
}
