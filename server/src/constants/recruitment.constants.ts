export const JOB_STATUSES = ["draft", "active", "paused", "closed", "archived"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const EMPLOYMENT_TYPES = ["Full-Time", "Part-Time", "Contract", "Internship", "Freelance"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORK_ARRANGEMENTS = ["On-Site", "Hybrid", "Remote"] as const;
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];

export const APPLICATION_STATUSES = [
  "New",
  "Under Review",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
  "Hired",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const FORM_FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "single_choice",
  "multiple_choice",
  "dropdown",
  "yes_no",
  "date",
  "file_upload",
  "resume_upload",
  "url",
  "experience_select",
] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const PROFILE_SECTIONS = [
  "personal",
  "contact",
  "education",
  "experience",
  "skills",
  "links",
  "documents",
  "job_specific",
] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

export interface IFieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  allowedFileTypes?: string[];
  maxFileSizeMB?: number;
}

export interface IFormFieldConfig {
  fieldId: string;
  standardKey?: string;
  label: string;
  description?: string;
  placeholder?: string;
  type: FormFieldType;
  required: boolean;
  enabled: boolean;
  order: number;
  section: ProfileSection;
  options?: string[];
  validation?: IFieldValidation;
}

export const STANDARD_CANDIDATE_FIELDS: Omit<IFormFieldConfig, "order">[] = [
  {
    fieldId: "std_full_name",
    standardKey: "fullName",
    label: "Full Name",
    description: "Enter your legal full name as it appears on official documents.",
    placeholder: "e.g., Aarav Sharma",
    type: "short_text",
    required: true,
    enabled: true,
    section: "personal",
    validation: { minLength: 2, maxLength: 120 },
  },
  {
    fieldId: "std_email",
    standardKey: "email",
    label: "Email Address",
    description: "We will send application updates and interview invites to this email.",
    placeholder: "name@example.com",
    type: "email",
    required: true,
    enabled: true,
    section: "contact",
    validation: { maxLength: 180 },
  },
  {
    fieldId: "std_phone",
    standardKey: "phone",
    label: "Phone Number",
    description: "Include country code if applying internationally.",
    placeholder: "+91 98765 43210",
    type: "phone",
    required: true,
    enabled: true,
    section: "contact",
    validation: { minLength: 7, maxLength: 25 },
  },
  {
    fieldId: "std_location",
    standardKey: "location",
    label: "Current Location",
    description: "City and country where you currently reside.",
    placeholder: "e.g., Bengaluru, India",
    type: "short_text",
    required: false,
    enabled: true,
    section: "personal",
    validation: { maxLength: 120 },
  },
  {
    fieldId: "std_qualification",
    standardKey: "qualification",
    label: "Highest Qualification",
    description: "Select or specify your highest completed degree or certification.",
    placeholder: "Select qualification",
    type: "dropdown",
    required: false,
    enabled: true,
    section: "education",
    options: ["High School / Diploma", "Bachelor's Degree", "Master's Degree", "MBA", "PhD", "Other"],
  },
  {
    fieldId: "std_college",
    standardKey: "college",
    label: "College / University",
    description: "Name of your alma mater or current institution.",
    placeholder: "e.g., IIT Delhi / Mumbai University",
    type: "short_text",
    required: false,
    enabled: true,
    section: "education",
    validation: { maxLength: 160 },
  },
  {
    fieldId: "std_employment_status",
    standardKey: "employmentStatus",
    label: "Current Employment Status",
    description: "Your current professional availability.",
    placeholder: "Select status",
    type: "single_choice",
    required: false,
    enabled: true,
    section: "experience",
    options: ["Employed Full-Time", "Employed Part-Time", "Freelancer / Consultant", "Fresher / Student", "Immediately Available"],
  },
  {
    fieldId: "std_total_experience",
    standardKey: "totalExperience",
    label: "Total Work Experience",
    description: "Total years of professional work experience.",
    placeholder: "Select experience range",
    type: "experience_select",
    required: false,
    enabled: true,
    section: "experience",
    options: ["Fresher (0 years)", "0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6 - 10 Years", "10+ Years"],
  },
  {
    fieldId: "std_relevant_experience",
    standardKey: "relevantExperience",
    label: "Relevant Experience",
    description: "Years of experience directly relevant to this role.",
    placeholder: "Select relevant experience",
    type: "experience_select",
    required: false,
    enabled: true,
    section: "experience",
    options: ["Fresher (0 years)", "0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6+ Years"],
  },
  {
    fieldId: "std_technical_skills",
    standardKey: "skills",
    label: "Technical Skills",
    description: "List your core tools, frameworks, or domain competencies (comma-separated).",
    placeholder: "e.g., React, Node.js, TypeScript, MongoDB",
    type: "long_text",
    required: false,
    enabled: true,
    section: "skills",
    validation: { maxLength: 1000 },
  },
  {
    fieldId: "std_portfolio_url",
    standardKey: "portfolioUrl",
    label: "Portfolio URL",
    description: "Link to your personal website, Dribbble, Behance, or project showcase.",
    placeholder: "https://yourportfolio.com",
    type: "url",
    required: false,
    enabled: true,
    section: "links",
  },
  {
    fieldId: "std_linkedin_url",
    standardKey: "linkedinUrl",
    label: "LinkedIn Profile",
    description: "Full URL to your LinkedIn profile.",
    placeholder: "https://linkedin.com/in/username",
    type: "url",
    required: false,
    enabled: true,
    section: "links",
  },
  {
    fieldId: "std_github_url",
    standardKey: "githubUrl",
    label: "GitHub Profile",
    description: "Full URL to your GitHub profile.",
    placeholder: "https://github.com/username",
    type: "url",
    required: false,
    enabled: true,
    section: "links",
  },
  {
    fieldId: "std_expected_salary",
    standardKey: "expectedSalary",
    label: "Expected Salary (Annual / Monthly)",
    description: "Indicate your compensation expectation and currency.",
    placeholder: "e.g., ₹8,00,000 LPA or $60,000/yr",
    type: "short_text",
    required: false,
    enabled: true,
    section: "experience",
    validation: { maxLength: 80 },
  },
  {
    fieldId: "std_notice_period",
    standardKey: "noticePeriod",
    label: "Notice Period",
    description: "How soon can you join if selected?",
    placeholder: "Select notice period",
    type: "dropdown",
    required: false,
    enabled: true,
    section: "experience",
    options: ["Immediate", "15 Days", "30 Days", "45 Days", "60 Days", "90 Days"],
  },
  {
    fieldId: "std_resume",
    standardKey: "resume",
    label: "Resume / CV",
    description: "Upload your updated resume in PDF, DOC, or DOCX format (max 10MB).",
    placeholder: "Upload Resume",
    type: "resume_upload",
    required: true,
    enabled: true,
    section: "documents",
    validation: { allowedFileTypes: [".pdf", ".doc", ".docx"], maxFileSizeMB: 10 },
  },
];

const pickStandard = (keys: string[], overrides: Record<string, Partial<IFormFieldConfig>> = {}): IFormFieldConfig[] => {
  return keys
    .map((key, idx) => {
      const found = STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === key);
      if (!found) return null;
      return {
        ...found,
        ...(overrides[key] || {}),
        enabled: true,
        order: idx,
      } as IFormFieldConfig;
    })
    .filter(Boolean) as IFormFieldConfig[];
};

export const RECRUITMENT_TEMPLATES: Record<
  string,
  { name: string; description: string; fields: IFormFieldConfig[] }
> = {
  blank: {
    name: "Blank Form",
    description: "Start from scratch and add only the fields you choose.",
    fields: [],
  },
  standard: {
    name: "Essential Core Fields",
    description: "Full Name, Email, Phone, Location, Experience, and Resume.",
    fields: pickStandard(["fullName", "email", "phone", "location", "totalExperience", "resume"]),
  },
  bde: {
    name: "Business Development Executive",
    description: "Tailored starter preset for BDE sales, lead gen, and client communication roles.",
    fields: [
      ...pickStandard(["fullName", "email", "phone", "location", "qualification"]),
      {
        fieldId: "bde_comm_skills",
        label: "Communication Skills Rating (1-10) & Languages",
        description: "Rate your verbal/written communication and list fluent languages.",
        placeholder: "e.g., 9/10 - English, Hindi",
        type: "short_text",
        required: true,
        enabled: true,
        order: 5,
        section: "skills",
      },
      {
        fieldId: "bde_sales_exp",
        label: "Sales Experience",
        description: "Years of direct B2B/B2C sales or business development experience.",
        placeholder: "Select experience",
        type: "experience_select",
        required: true,
        enabled: true,
        order: 6,
        section: "experience",
        options: ["Fresher (0 years)", "0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6+ Years"],
      },
      {
        fieldId: "bde_lead_gen_exp",
        label: "Lead Generation Experience",
        description: "Describe tools and channels you have used (LinkedIn Sales Nav, cold email, outbound calls, Upwork, etc.).",
        placeholder: "Detail your outbound & inbound lead generation experience...",
        type: "long_text",
        required: true,
        enabled: true,
        order: 7,
        section: "job_specific",
      },
      {
        fieldId: "bde_client_handling",
        label: "Client Handling Experience",
        description: "Have you handled discovery calls, proposals, and deal closures?",
        placeholder: "Select an option",
        type: "yes_no",
        required: true,
        enabled: true,
        order: 8,
        section: "job_specific",
        options: ["Yes", "No"],
      },
      {
        fieldId: "bde_why_Softverra",
        label: "Why do you want to join Softverra?",
        description: "Share what excites you about growing Softverra Technologies.",
        placeholder: "Tell us about your motivation and goals...",
        type: "long_text",
        required: true,
        enabled: true,
        order: 9,
        section: "job_specific",
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "resume")!,
        order: 10,
      },
    ],
  },
  fullstack: {
    name: "Full Stack Developer",
    description: "Tailored starter preset for React, Node.js, database, and portfolio engineering roles.",
    fields: [
      ...pickStandard(["fullName", "email", "phone", "location", "qualification"]),
      {
        fieldId: "fs_prog_langs",
        label: "Programming Languages",
        description: "List languages you are proficient in.",
        placeholder: "e.g., TypeScript, JavaScript, Python, Go",
        type: "short_text",
        required: true,
        enabled: true,
        order: 5,
        section: "skills",
      },
      {
        fieldId: "fs_frontend_tech",
        label: "Frontend Technologies",
        description: "Select or describe your frontend stack.",
        placeholder: "e.g., Next.js, React, Tailwind CSS, Redux",
        type: "short_text",
        required: true,
        enabled: true,
        order: 6,
        section: "skills",
      },
      {
        fieldId: "fs_backend_tech",
        label: "Backend Technologies",
        description: "Describe your API & server-side frameworks.",
        placeholder: "e.g., Node.js, Express, NestJS, GraphQL",
        type: "short_text",
        required: true,
        enabled: true,
        order: 7,
        section: "skills",
      },
      {
        fieldId: "fs_react_exp",
        label: "React Experience",
        description: "Years of hands-on production React / Next.js experience.",
        placeholder: "Select React experience",
        type: "experience_select",
        required: true,
        enabled: true,
        order: 8,
        section: "experience",
        options: ["0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6+ Years"],
      },
      {
        fieldId: "fs_node_exp",
        label: "Node.js Experience",
        description: "Years of hands-on Node.js backend experience.",
        placeholder: "Select Node.js experience",
        type: "experience_select",
        required: true,
        enabled: true,
        order: 9,
        section: "experience",
        options: ["0 - 1 Year", "1 - 2 Years", "2 - 4 Years", "4 - 6 Years", "6+ Years"],
      },
      {
        fieldId: "fs_db_knowledge",
        label: "Database Knowledge",
        description: "Select databases you have worked with in production.",
        type: "multiple_choice",
        required: true,
        enabled: true,
        order: 10,
        section: "skills",
        options: ["MongoDB", "PostgreSQL", "MySQL", "Redis", "Prisma / Mongoose", "SQLite"],
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "githubUrl")!,
        required: true,
        order: 11,
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "portfolioUrl")!,
        order: 12,
      },
      {
        fieldId: "fs_live_projects",
        label: "Live Projects URLs",
        description: "Share links to 1-3 live deployed applications you built.",
        placeholder: "https://app1.com, https://app2.com",
        type: "long_text",
        required: false,
        enabled: true,
        order: 13,
        section: "links",
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "totalExperience")!,
        required: true,
        order: 14,
      },
      {
        fieldId: "fs_project_desc",
        label: "Technical Project Description",
        description: "Describe the most complex technical architecture or problem you solved recently.",
        placeholder: "Explain system architecture, scale, challenges, and your exact contributions...",
        type: "long_text",
        required: true,
        enabled: true,
        order: 15,
        section: "job_specific",
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "resume")!,
        order: 16,
      },
    ],
  },
  uiux: {
    name: "UI/UX Designer",
    description: "Starter preset for Product & UI/UX Designers.",
    fields: [
      ...pickStandard(["fullName", "email", "phone", "location", "totalExperience", "portfolioUrl"]),
      {
        fieldId: "ux_tools",
        label: "Primary Design Tools",
        type: "multiple_choice",
        required: true,
        enabled: true,
        order: 6,
        section: "skills",
        options: ["Figma", "Adobe XD", "Framer", "Webflow", "Illustrator", "Prototyping / Design Systems"],
      },
      {
        fieldId: "ux_case_study",
        label: "Best Case Study Link & Walkthrough",
        placeholder: "Link to your strongest UX case study and what problem it solved...",
        type: "long_text",
        required: true,
        enabled: true,
        order: 7,
        section: "job_specific",
      },
      {
        ...STANDARD_CANDIDATE_FIELDS.find((f) => f.standardKey === "resume")!,
        order: 8,
      },
    ],
  },
};
