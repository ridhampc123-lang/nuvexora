import path from "path";
import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import { IFormFieldConfig } from "../constants/recruitment.constants.js";
import { ApiError } from "../utils/api-error.js";

const SAFE_UPLOAD_EXTENSIONS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
]);

const RESUME_ONLY_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);

const ALLOWED_MIME_BY_EXT: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg", "image/pjpeg"],
  ".jpeg": ["image/jpeg", "image/pjpeg"],
  ".webp": ["image/webp"],
  ".txt": ["text/plain"],
};

export const getPrivateRecruitmentRoot = (): string => {
  const serverRoot = process.cwd().endsWith("server")
    ? process.cwd()
    : path.join(process.cwd(), "server");
  const dir = path.resolve(serverRoot, "private_storage", "recruitment");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

const verifyMagicBytes = (ext: string, buf: Buffer): boolean => {
  if (!buf || buf.length < 4) {
    return ext === ".txt" && buf.length > 0;
  }

  switch (ext) {
    case ".pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case ".doc":
      return (
        buf[0] === 0xd0 &&
        buf[1] === 0xcf &&
        buf[2] === 0x11 &&
        buf[3] === 0xe0
      );
    case ".docx":
      return (
        buf[0] === 0x50 &&
        buf[1] === 0x4b &&
        (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)
      );
    case ".png":
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    case ".jpg":
    case ".jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case ".webp":
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case ".txt": {
      // Ensure plain text does not contain NUL bytes (binary executable masquerade)
      return !buf.subarray(0, Math.min(buf.length, 1024)).includes(0x00);
    }
    default:
      return false;
  }
};

export const sanitizeOriginalFilename = (name: string): string => {
  const base = path.basename(name || "document");
  return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "document";
};

export const validateUploadedRecruitmentFile = (
  file: Express.Multer.File,
  field: IFormFieldConfig
): { ext: string; mimeType: string } => {
  const original = file.originalname || "";
  const ext = path.extname(original).toLowerCase();

  if (!ext || !SAFE_UPLOAD_EXTENSIONS.has(ext)) {
    throw new ApiError(
      400,
      `Invalid file extension for "${field.label}". Allowed formats: PDF, DOC, DOCX${
        field.type === "file_upload" ? ", PNG, JPG, WEBP, TXT" : ""
      }.`
    );
  }

  if (field.type === "resume_upload" && !RESUME_ONLY_EXTENSIONS.has(ext)) {
    throw new ApiError(
      400,
      `Resume "${field.label}" must be a PDF, DOC, or DOCX document.`
    );
  }

  const configuredTypes = field.validation?.allowedFileTypes;
  if (Array.isArray(configuredTypes) && configuredTypes.length > 0) {
    const normalizedAllowed = configuredTypes.map((t) =>
      t.startsWith(".") ? t.toLowerCase() : `.${t.toLowerCase()}`
    );
    if (!normalizedAllowed.includes(ext)) {
      throw new ApiError(
        400,
        `File type "${ext}" is not permitted for "${field.label}". Allowed: ${normalizedAllowed.join(", ")}`
      );
    }
  }

  const maxMB = Math.min(Math.max(field.validation?.maxFileSizeMB || 10, 1), 15);
  if (file.size > maxMB * 1024 * 1024) {
    throw new ApiError(
      400,
      `File "${file.originalname}" exceeds the ${maxMB}MB limit for "${field.label}".`
    );
  }

  const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
  const actualMime = (file.mimetype || "").toLowerCase();
  if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
    throw new ApiError(
      400,
      `MIME type mismatch for "${file.originalname}" (${actualMime || "unknown"}).`
    );
  }

  if (!verifyMagicBytes(ext, file.buffer)) {
    throw new ApiError(
      400,
      `File "${file.originalname}" failed binary signature verification. Please upload a genuine ${ext.toUpperCase()} file.`
    );
  }

  return { ext, mimeType: actualMime || expectedMimes[0] || "application/octet-stream" };
};

export const savePrivateRecruitmentFile = (
  jobId: string,
  file: Express.Multer.File
): {
  fileId: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
} => {
  const root = getPrivateRecruitmentRoot();
  const safeJobFolder = String(jobId).replace(/[^a-zA-Z0-9_-]/g, "");
  const jobDir = path.resolve(root, safeJobFolder);
  if (!jobDir.startsWith(root + path.sep)) {
    throw new ApiError(400, "Invalid storage directory target");
  }
  if (!fs.existsSync(jobDir)) {
    fs.mkdirSync(jobDir, { recursive: true });
  }

  const fileId = crypto.randomUUID();
  const ext = path.extname(file.originalname || "").toLowerCase();
  const storedName = `${fileId}${ext}`;
  const targetPath = path.resolve(jobDir, storedName);
  if (!targetPath.startsWith(jobDir + path.sep)) {
    throw new ApiError(400, "Invalid storage file path");
  }

  fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });

  return {
    fileId,
    originalName: sanitizeOriginalFilename(file.originalname),
    storedName,
    relativePath: path.join(safeJobFolder, storedName),
    mimeType: file.mimetype,
    sizeBytes: file.size,
  };
};

export const resolvePrivateRecruitmentFilePath = (relativePath: string): string => {
  const root = getPrivateRecruitmentRoot();
  const resolved = path.resolve(root, relativePath);
  if (!resolved.startsWith(root + path.sep)) {
    throw new ApiError(403, "Access denied: invalid file path");
  }
  return resolved;
};

export const deletePrivateRecruitmentFile = (relativePath?: string | null): void => {
  if (!relativePath) return;
  try {
    const resolved = resolvePrivateRecruitmentFilePath(relativePath);
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.warn("Private recruitment file cleanup warning:", err);
  }
};

export const deleteJobPrivateStorage = (jobId: string): void => {
  try {
    const root = getPrivateRecruitmentRoot();
    const safeJobFolder = String(jobId).replace(/[^a-zA-Z0-9_-]/g, "");
    const jobDir = path.resolve(root, safeJobFolder);
    if (jobDir.startsWith(root + path.sep) && fs.existsSync(jobDir)) {
      fs.rmSync(jobDir, { recursive: true, force: true });
    }
  } catch (err) {
    console.warn("Private job directory cleanup warning:", err);
  }
};

export const recruitmentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // hard ceiling 15MB per file
    files: 6,
    fields: 50,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!SAFE_UPLOAD_EXTENSIONS.has(ext)) {
      return cb(
        new ApiError(
          400,
          `Unsupported file type "${ext || "unknown"}". Only PDF, DOC, DOCX, PNG, JPG, WEBP, and TXT files are permitted.`
        ) as any
      );
    }
    cb(null, true);
  },
});
