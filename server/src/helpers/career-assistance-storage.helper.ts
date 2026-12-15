import path from "path";
import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import { ApiError } from "../utils/api-error.js";

const RESUME_ONLY_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);
const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5MB strict limit

const ALLOWED_MIME_BY_EXT: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
};

export const getPrivateCareerAssistanceRoot = (): string => {
  const serverRoot = process.cwd().endsWith("server")
    ? process.cwd()
    : path.join(process.cwd(), "server");
  const dir = path.resolve(serverRoot, "private_storage", "career_assistance");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

const verifyResumeMagicBytes = (ext: string, buf: Buffer): boolean => {
  if (!buf || buf.length < 4) return false;
  switch (ext) {
    case ".pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case ".doc":
      return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
    case ".docx":
      return (
        buf[0] === 0x50 &&
        buf[1] === 0x4b &&
        (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)
      );
    default:
      return false;
  }
};

export const sanitizeResumeFilename = (name: string): string => {
  const base = path.basename(name || "resume");
  return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "resume";
};

export const validateCareerAssistanceResume = (
  file: Express.Multer.File
): { ext: string; mimeType: string } => {
  const original = file.originalname || "";
  const ext = path.extname(original).toLowerCase();

  if (!ext || !RESUME_ONLY_EXTENSIONS.has(ext)) {
    throw new ApiError(400, "Resume must be a PDF, DOC, or DOCX file.");
  }

  if (!file.size || file.size > MAX_RESUME_SIZE_BYTES) {
    throw new ApiError(400, "Resume file size must be 5MB or less.");
  }

  const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
  const actualMime = (file.mimetype || "").toLowerCase();
  if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
    throw new ApiError(400, `Invalid resume MIME type (${actualMime || "unknown"}).`);
  }

  if (!verifyResumeMagicBytes(ext, file.buffer)) {
    throw new ApiError(
      400,
      `Resume failed binary signature verification. Please upload a valid ${ext.toUpperCase()} document.`
    );
  }

  return {
    ext,
    mimeType: actualMime || expectedMimes[0] || "application/octet-stream",
  };
};

export const savePrivateCareerAssistanceResume = (
  registrationReference: string,
  file: Express.Multer.File
): {
  fileId: string;
  originalName: string;
  storedName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
} => {
  const validated = validateCareerAssistanceResume(file);
  const root = getPrivateCareerAssistanceRoot();
  const safeFolder = String(registrationReference).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeFolder) {
    throw new ApiError(400, "Invalid registration reference for storage.");
  }

  const folderDir = path.resolve(root, safeFolder);
  if (!folderDir.startsWith(root + path.sep)) {
    throw new ApiError(400, "Invalid storage directory target.");
  }
  if (!fs.existsSync(folderDir)) {
    fs.mkdirSync(folderDir, { recursive: true });
  }

  const fileId = crypto.randomUUID();
  const storedName = `${fileId}${validated.ext}`;
  const targetPath = path.resolve(folderDir, storedName);
  if (!targetPath.startsWith(folderDir + path.sep)) {
    throw new ApiError(400, "Invalid storage file target.");
  }

  fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });

  return {
    fileId,
    originalName: sanitizeResumeFilename(file.originalname),
    storedName,
    relativePath: path.join(safeFolder, storedName),
    mimeType: validated.mimeType,
    sizeBytes: file.size,
    uploadedAt: new Date(),
  };
};

export const resolvePrivateCareerAssistanceResumePath = (relativePath: string): string => {
  const root = getPrivateCareerAssistanceRoot();
  const resolved = path.resolve(root, relativePath);
  if (!resolved.startsWith(root + path.sep)) {
    throw new ApiError(403, "Access denied: invalid resume path.");
  }
  return resolved;
};

export const deletePrivateCareerAssistanceResume = (relativePath?: string | null): void => {
  if (!relativePath) return;
  try {
    const resolved = resolvePrivateCareerAssistanceResumePath(relativePath);
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.warn("Career Assistance resume cleanup warning:", err);
  }
};

export const deleteCareerAssistanceFolder = (registrationReference: string): void => {
  try {
    const root = getPrivateCareerAssistanceRoot();
    const safeFolder = String(registrationReference).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeFolder) return;
    const folderDir = path.resolve(root, safeFolder);
    if (folderDir.startsWith(root + path.sep) && fs.existsSync(folderDir)) {
      fs.rmSync(folderDir, { recursive: true, force: true });
    }
  } catch (err) {
    console.warn("Career Assistance folder cleanup warning:", err);
  }
};

export const careerAssistanceUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_SIZE_BYTES,
    files: 1,
    fields: 35,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!RESUME_ONLY_EXTENSIONS.has(ext)) {
      return cb(
        new ApiError(400, "Only PDF, DOC, and DOCX resume files are allowed.") as any
      );
    }
    cb(null, true);
  },
});
