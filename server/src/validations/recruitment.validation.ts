import { z } from "zod";
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  FORM_FIELD_TYPES,
  IFormFieldConfig,
  JOB_STATUSES,
  PROFILE_SECTIONS,
  WORK_ARRANGEMENTS,
} from "../constants/recruitment.constants.js";
import { validateUploadedRecruitmentFile } from "../helpers/recruitment-storage.helper.js";

const optionalDateSchema = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  });

export const createJobPositionSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, "Job title must be at least 2 characters").max(180),
    department: z.string().trim().min(2, "Department is required").max(100),
    description: z.string().trim().min(10, "Job description must be at least 10 characters").max(15000),
    responsibilities: z.array(z.string().trim().max(500)).optional().default([]),
    requiredSkills: z.array(z.string().trim().max(120)).optional().default([]),
    requirements: z.array(z.string().trim().max(500)).optional().default([]),
    qualifications: z.array(z.string().trim().max(300)).optional().default([]),
    experienceRequirement: z.string().trim().max(120).optional().default("1 - 3 Years"),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional().default("Full-Time"),
    workArrangement: z.enum(WORK_ARRANGEMENTS).optional().default("Hybrid"),
    location: z.string().trim().min(2, "Location is required").max(160),
    salaryRange: z.string().trim().max(120).optional().default(""),
    openingsCount: z.coerce.number().int().min(1).max(500).optional().default(1),
    applicationDeadline: optionalDateSchema,
    linkExpiresAt: optionalDateSchema,
    status: z.enum(JOB_STATUSES).optional().default("draft"),
    linkActive: z.boolean().optional().default(true),
    showDescriptionOnPublicForm: z.boolean().optional().default(true),
    templateKey: z.string().trim().optional(),
  }),
});

export const updateJobPositionSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(180).optional(),
    department: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().min(10).max(15000).optional(),
    responsibilities: z.array(z.string().trim().max(500)).optional(),
    requiredSkills: z.array(z.string().trim().max(120)).optional(),
    requirements: z.array(z.string().trim().max(500)).optional(),
    qualifications: z.array(z.string().trim().max(300)).optional(),
    experienceRequirement: z.string().trim().max(120).optional(),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    workArrangement: z.enum(WORK_ARRANGEMENTS).optional(),
    location: z.string().trim().min(2).max(160).optional(),
    salaryRange: z.string().trim().max(120).optional(),
    openingsCount: z.coerce.number().int().min(1).max(500).optional(),
    applicationDeadline: optionalDateSchema,
    linkExpiresAt: optionalDateSchema,
    status: z.enum(JOB_STATUSES).optional(),
    linkActive: z.boolean().optional(),
    showDescriptionOnPublicForm: z.boolean().optional(),
  }),
});

export const updateJobLinkSchema = z.object({
  body: z.object({
    linkActive: z.boolean().optional(),
    status: z.enum(JOB_STATUSES).optional(),
    applicationDeadline: optionalDateSchema,
    linkExpiresAt: optionalDateSchema,
    showDescriptionOnPublicForm: z.boolean().optional(),
    regenerateToken: z.boolean().optional(),
  }),
});

const formFieldValidationSchema = z
  .object({
    minLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLength: z.coerce.number().int().min(1).max(20000).optional(),
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
    pattern: z.string().max(250).optional(),
    allowedFileTypes: z.array(z.string().trim().max(20)).optional(),
    maxFileSizeMB: z.coerce.number().min(1).max(15).optional(),
  })
  .optional();

export const formFieldSchema = z.object({
  fieldId: z.string().trim().min(1).max(120),
  standardKey: z.string().trim().max(80).optional(),
  label: z.string().trim().min(1, "Question title is required").max(300),
  description: z.string().trim().max(1000).optional().default(""),
  placeholder: z.string().trim().max(300).optional().default(""),
  type: z.enum(FORM_FIELD_TYPES),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
  order: z.coerce.number().int().min(0).default(0),
  section: z.enum(PROFILE_SECTIONS).default("job_specific"),
  options: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  validation: formFieldValidationSchema,
});

export const saveApplicationFormSchema = z.object({
  body: z.object({
    fields: z.array(formFieldSchema).max(100, "Maximum 100 questions per form"),
    activateJob: z.boolean().optional(),
  }),
});

export const updateApplicationStatusSchema = z.object({
  body: z.object({
    status: z.enum(APPLICATION_STATUSES),
    reason: z.string().trim().max(500).optional().default(""),
  }),
});

export const createApplicationNoteSchema = z.object({
  body: z.object({
    note: z.string().trim().min(1, "Note cannot be empty").max(4000),
  }),
});

const sanitizePlainText = (val: unknown): string => {
  if (val === null || val === undefined) return "";
  return String(val).replace(/\0/g, "").trim();
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s().-]{7,25}$/;

export interface ValidatedSubmissionResult {
  errors: Array<{ fieldId: string; label: string; message: string }>;
  sanitizedAnswers: Array<{
    fieldId: string;
    standardKey?: string;
    label: string;
    type: string;
    section: IFormFieldConfig["section"];
    value: any;
  }>;
  candidateInformation: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    qualification: string;
    experience: string;
  };
  validatedFiles: Array<{
    field: IFormFieldConfig;
    file: Express.Multer.File;
    ext: string;
    mimeType: string;
  }>;
}

export const validateCandidateSubmission = (
  formFields: IFormFieldConfig[],
  rawAnswers: Record<string, any>,
  filesByFieldId: Map<string, Express.Multer.File>
): ValidatedSubmissionResult => {
  const errors: Array<{ fieldId: string; label: string; message: string }> = [];
  const sanitizedAnswers: ValidatedSubmissionResult["sanitizedAnswers"] = [];
  const validatedFiles: ValidatedSubmissionResult["validatedFiles"] = [];

  const candidateInformation = {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    qualification: "",
    experience: "",
  };

  const enabledFields = [...formFields]
    .filter((f) => f.enabled !== false)
    .sort((a, b) => a.order - b.order);

  for (const field of enabledFields) {
    const isFileField = field.type === "file_upload" || field.type === "resume_upload";

    if (isFileField) {
      const uploadedFile = filesByFieldId.get(field.fieldId);
      if (!uploadedFile) {
        if (field.required) {
          errors.push({
            fieldId: field.fieldId,
            label: field.label,
            message: `${field.label} is required.`,
          });
        }
        continue;
      }

      try {
        const verified = validateUploadedRecruitmentFile(uploadedFile, field);
        validatedFiles.push({
          field,
          file: uploadedFile,
          ext: verified.ext,
          mimeType: verified.mimeType,
        });
        sanitizedAnswers.push({
          fieldId: field.fieldId,
          standardKey: field.standardKey,
          label: field.label,
          type: field.type,
          section: field.section || "documents",
          value: uploadedFile.originalname,
        });
      } catch (err: any) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: err?.message || `Invalid file for ${field.label}.`,
        });
      }
      continue;
    }

    const rawVal = rawAnswers?.[field.fieldId];

    // Multiple choice expects array
    if (field.type === "multiple_choice") {
      const arr = Array.isArray(rawVal)
        ? rawVal.map((v) => sanitizePlainText(v)).filter(Boolean)
        : typeof rawVal === "string" && rawVal.trim()
        ? [sanitizePlainText(rawVal)]
        : [];

      if (field.required && arr.length === 0) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Please select at least one option for "${field.label}".`,
        });
        continue;
      }

      if (arr.length > 0 && Array.isArray(field.options) && field.options.length > 0) {
        const invalidOpt = arr.find((item) => !field.options!.includes(item));
        if (invalidOpt) {
          errors.push({
            fieldId: field.fieldId,
            label: field.label,
            message: `Invalid selection "${invalidOpt}" for "${field.label}".`,
          });
          continue;
        }
      }

      sanitizedAnswers.push({
        fieldId: field.fieldId,
        standardKey: field.standardKey,
        label: field.label,
        type: field.type,
        section: field.section || "job_specific",
        value: arr,
      });
      continue;
    }

    const strVal = sanitizePlainText(rawVal);

    if (field.required && !strVal) {
      errors.push({
        fieldId: field.fieldId,
        label: field.label,
        message: `${field.label} is required.`,
      });
      continue;
    }

    if (!strVal) {
      sanitizedAnswers.push({
        fieldId: field.fieldId,
        standardKey: field.standardKey,
        label: field.label,
        type: field.type,
        section: field.section || "job_specific",
        value: "",
      });
      continue;
    }

    // Type-specific validation
    if (field.type === "email") {
      if (!EMAIL_REGEX.test(strVal)) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Please enter a valid email address for "${field.label}".`,
        });
        continue;
      }
    } else if (field.type === "phone") {
      const digitsOnly = strVal.replace(/\D/g, "");
      if (!PHONE_REGEX.test(strVal) || digitsOnly.length < 7 || digitsOnly.length > 15) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Please enter a valid phone number for "${field.label}".`,
        });
        continue;
      }
    } else if (field.type === "number") {
      const numVal = Number(strVal);
      if (Number.isNaN(numVal) || !Number.isFinite(numVal)) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `"${field.label}" must be a valid number.`,
        });
        continue;
      }
      if (field.validation?.min !== undefined && numVal < field.validation.min) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `"${field.label}" must be at least ${field.validation.min}.`,
        });
        continue;
      }
      if (field.validation?.max !== undefined && numVal > field.validation.max) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `"${field.label}" must be at most ${field.validation.max}.`,
        });
        continue;
      }
    } else if (field.type === "url") {
      try {
        const parsed = new URL(strVal);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Invalid protocol");
        }
      } catch {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Please enter a valid http/https URL for "${field.label}".`,
        });
        continue;
      }
    } else if (field.type === "date") {
      const d = new Date(strVal);
      if (Number.isNaN(d.getTime())) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Please enter a valid date for "${field.label}".`,
        });
        continue;
      }
    } else if (field.type === "yes_no") {
      if (!["Yes", "No"].includes(strVal)) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `"${field.label}" must be Yes or No.`,
        });
        continue;
      }
    } else if (
      field.type === "single_choice" ||
      field.type === "dropdown" ||
      field.type === "experience_select"
    ) {
      if (Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(strVal)) {
        errors.push({
          fieldId: field.fieldId,
          label: field.label,
          message: `Invalid selection for "${field.label}".`,
        });
        continue;
      }
    }

    // String length & pattern validation
    if (field.validation?.minLength && strVal.length < field.validation.minLength) {
      errors.push({
        fieldId: field.fieldId,
        label: field.label,
        message: `"${field.label}" must be at least ${field.validation.minLength} characters.`,
      });
      continue;
    }
    if (field.validation?.maxLength && strVal.length > field.validation.maxLength) {
      errors.push({
        fieldId: field.fieldId,
        label: field.label,
        message: `"${field.label}" must not exceed ${field.validation.maxLength} characters.`,
      });
      continue;
    }
    if (field.validation?.pattern) {
      try {
        const regex = new RegExp(field.validation.pattern);
        if (!regex.test(strVal)) {
          errors.push({
            fieldId: field.fieldId,
            label: field.label,
            message: `"${field.label}" does not match the required format.`,
          });
          continue;
        }
      } catch {
        // Ignore malformed admin regex safely
      }
    }

    // Populate summary candidateInformation fields cleanly
    const lowerLabel = field.label.toLowerCase();
    if (field.standardKey === "fullName" || (!candidateInformation.fullName && lowerLabel.includes("full name"))) {
      candidateInformation.fullName = strVal;
    } else if (field.standardKey === "email" || (!candidateInformation.email && field.type === "email")) {
      candidateInformation.email = strVal.toLowerCase();
    } else if (field.standardKey === "phone" || (!candidateInformation.phone && field.type === "phone")) {
      candidateInformation.phone = strVal;
    } else if (field.standardKey === "location" || (!candidateInformation.location && lowerLabel.includes("location"))) {
      candidateInformation.location = strVal;
    } else if (
      field.standardKey === "qualification" ||
      (!candidateInformation.qualification && lowerLabel.includes("qualification"))
    ) {
      candidateInformation.qualification = strVal;
    } else if (
      field.standardKey === "totalExperience" ||
      field.standardKey === "relevantExperience" ||
      (!candidateInformation.experience &&
        (field.type === "experience_select" || lowerLabel.includes("experience")))
    ) {
      if (!candidateInformation.experience) {
        candidateInformation.experience = strVal;
      }
    }

    sanitizedAnswers.push({
      fieldId: field.fieldId,
      standardKey: field.standardKey,
      label: field.label,
      type: field.type,
      section: field.section || "job_specific",
      value: field.type === "number" ? Number(strVal) : strVal,
    });
  }

  if (!candidateInformation.fullName) {
    const firstText = sanitizedAnswers.find(
      (a) => a.type === "short_text" && typeof a.value === "string" && a.value.length > 0
    );
    candidateInformation.fullName = firstText ? String(firstText.value) : "Candidate";
  }

  return {
    errors,
    sanitizedAnswers,
    candidateInformation,
    validatedFiles,
  };
};
