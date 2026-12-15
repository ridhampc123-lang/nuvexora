export type JobStatus = "draft" | "active" | "paused" | "closed" | "archived";
export type EmploymentType = "Full-Time" | "Part-Time" | "Contract" | "Internship" | "Freelance";
export type WorkArrangement = "On-Site" | "Hybrid" | "Remote";

export type ApplicationStatus =
  | "New"
  | "Under Review"
  | "Shortlisted"
  | "Interview Scheduled"
  | "Selected"
  | "Rejected"
  | "Hired";

export type FormFieldType =
  | "short_text"
  | "long_text"
  | "email"
  | "phone"
  | "number"
  | "single_choice"
  | "multiple_choice"
  | "dropdown"
  | "yes_no"
  | "date"
  | "file_upload"
  | "resume_upload"
  | "url"
  | "experience_select";

export type ProfileSection =
  | "personal"
  | "contact"
  | "education"
  | "experience"
  | "skills"
  | "links"
  | "documents"
  | "job_specific";

export interface FieldValidationRules {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  allowedFileTypes?: string[];
  maxFileSizeMB?: number;
}

export interface FormFieldConfig {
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
  validation?: FieldValidationRules;
}

export interface JobStats {
  total: number;
  pending: number;
  newCount: number;
  underReview: number;
  shortlisted: number;
  interviewScheduled: number;
  selected: number;
  rejected: number;
  hired: number;
}

export interface JobPositionItem {
  _id: string;
  title: string;
  slug: string;
  department: string;
  location: string;
  employmentType: EmploymentType;
  workArrangement: WorkArrangement;
  experienceRequirement: string;
  salaryRange?: string;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  qualifications: string[];
  openingsCount?: number;
  applicationDeadline?: string | null;
  linkExpiresAt?: string | null;
  status: JobStatus;
  isOpen: boolean;
  applicationToken: string;
  linkActive: boolean;
  showDescriptionOnPublicForm: boolean;
  publishedFormVersion: number;
  createdAt: string;
  updatedAt: string;
  stats?: JobStats;
  hasPublishedForm?: boolean;
  enabledFieldsCount?: number;
  totalConfiguredFields?: number;
}

export interface ApplicationFormDoc {
  _id?: string;
  jobId: string;
  version: number;
  fields: FormFieldConfig[];
  published: boolean;
  isDraft: boolean;
  publishedAt?: string | null;
  updatedAt?: string;
}

export interface FormBuilderResponse {
  job: JobPositionItem;
  draftForm: ApplicationFormDoc;
  publishedForm: ApplicationFormDoc | null;
  versions: Array<{
    version: number;
    published: boolean;
    publishedAt?: string | null;
    fieldsCount: number;
    enabledCount: number;
    updatedAt: string;
  }>;
  standardFields: Omit<FormFieldConfig, "order">[];
  templates: Array<{
    key: string;
    name: string;
    description: string;
    fields: FormFieldConfig[];
  }>;
}

export interface ApplicationAnswer {
  fieldId: string;
  standardKey?: string;
  label: string;
  type: string;
  section: ProfileSection;
  value: string | number | boolean | string[] | null;
}

export interface ApplicationAttachment {
  fileId: string;
  fieldId: string;
  fieldLabel: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  isResume: boolean;
  uploadedAt: string;
}

export interface JobApplicationItem {
  _id: string;
  applicationReference: string;
  jobId: string | JobPositionItem;
  formVersion: number;
  candidateInformation: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    qualification?: string;
    experience?: string;
  };
  answers: ApplicationAnswer[];
  attachments: ApplicationAttachment[];
  resumeFile?: {
    fileId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  status: ApplicationStatus;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationStatusHistoryItem {
  _id: string;
  applicationId: string;
  previousStatus: ApplicationStatus | null;
  newStatus: ApplicationStatus;
  changedByName: string;
  reason?: string;
  timestamp: string;
}

export interface ApplicationNoteItem {
  _id: string;
  applicationId: string;
  adminId: string;
  adminName: string;
  note: string;
  createdAt: string;
}

export interface PublicJobApplicationPayload {
  available: boolean;
  reason?: string;
  job?: {
    title: string;
    department: string;
    location: string;
    employmentType: EmploymentType;
    workArrangement: WorkArrangement;
    experienceRequirement: string;
    openingsCount?: number;
    applicationDeadline?: string | null;
    showDescriptionOnPublicForm: boolean;
    description?: string;
    responsibilities?: string[];
    requiredSkills?: string[];
    qualifications?: string[];
  };
  form?: {
    version: number;
    fields: FormFieldConfig[];
  };
}

export const FIELD_TYPE_META: Array<{
  type: FormFieldType;
  label: string;
  description: string;
  supportsOptions?: boolean;
}> = [
  { type: "short_text", label: "Short Text", description: "Single-line text response" },
  { type: "long_text", label: "Long Text", description: "Multi-line paragraph answer" },
  { type: "email", label: "Email", description: "Validated email address" },
  { type: "phone", label: "Phone Number", description: "Contact telephone number" },
  { type: "number", label: "Number", description: "Numeric value with optional min/max" },
  { type: "single_choice", label: "Single Choice", description: "Radio button selection", supportsOptions: true },
  { type: "multiple_choice", label: "Multiple Choice", description: "Checkboxes for multiple answers", supportsOptions: true },
  { type: "dropdown", label: "Dropdown", description: "Compact select menu", supportsOptions: true },
  { type: "yes_no", label: "Yes / No", description: "Binary Yes or No toggle" },
  { type: "date", label: "Date", description: "Calendar date picker" },
  { type: "file_upload", label: "File Upload", description: "Supporting documents or portfolio PDF" },
  { type: "resume_upload", label: "Resume Upload", description: "Dedicated CV/Resume PDF, DOC, DOCX" },
  { type: "url", label: "URL / Link", description: "Validated website, GitHub, or portfolio link" },
  { type: "experience_select", label: "Experience Selection", description: "Years of experience selector", supportsOptions: true },
];

export const PROFILE_SECTION_LABELS: Record<ProfileSection, string> = {
  personal: "Personal Information",
  contact: "Contact Information",
  education: "Education",
  experience: "Professional Experience",
  skills: "Technical Skills",
  links: "Portfolio & Social Links",
  documents: "Resume / Attachments",
  job_specific: "Job-Specific Answers",
};

export const APPLICATION_STATUS_LIST: ApplicationStatus[] = [
  "New",
  "Under Review",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
  "Hired",
];
