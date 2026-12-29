import path from "path";
import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import { ApiError } from "../utils/api-error.js";
import { IStoredFileMeta } from "../models/student-task.model.js";

const BINARY_EXTENSIONS = new Set([".pdf", ".docx", ".pptx", ".zip", ".jpg", ".jpeg", ".png"]);
const SOURCE_CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".java",
  ".cpp",
  ".c",
  ".cs",
  ".go",
  ".rs",
  ".html",
  ".css",
  ".scss",
  ".json",
  ".sql",
  ".md",
  ".txt",
]);

export const ALL_PERMITTED_STUDENT_EXTENSIONS = new Set([
  ...BINARY_EXTENSIONS,
  ...SOURCE_CODE_EXTENSIONS,
]);

const FORBIDDEN_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".msi",
  ".dll",
  ".vbs",
  ".scr",
  ".com",
  ".pif",
  ".jar",
  ".php",
]);

const MAX_STUDENT_FILE_BYTES = 25 * 1024 * 1024; // 25MB hard ceiling

export type StudentStorageBucket = "tasks" | "submissions" | "resources" | "meetings" | "tickets";

export const getStudentPrivateStorageRoot = (): string => {
  const serverRoot = process.cwd().endsWith("server")
    ? process.cwd()
    : path.join(process.cwd(), "server");
  const dir = path.resolve(serverRoot, "private_storage", "student_portal");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

export const getStudentBucketDir = (bucket: StudentStorageBucket): string => {
  const dir = path.resolve(getStudentPrivateStorageRoot(), bucket);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

export const sanitizeStudentFilename = (name: string): string => {
  const base = path.basename(name || "file");
  return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "file";
};

const verifyBinaryMagicBytes = (ext: string, buf: Buffer): boolean => {
  if (!buf || buf.length < 4) return false;
  switch (ext) {
    case ".pdf":
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    case ".docx":
    case ".pptx":
    case ".zip":
      return (
        buf[0] === 0x50 &&
        buf[1] === 0x4b &&
        (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)
      );
    case ".png":
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    case ".jpg":
    case ".jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    default:
      return false;
  }
};

const verifySafeTextContent = (buf: Buffer): boolean => {
  if (!buf) return false;
  // Reject MZ (PE executable) or ELF binary headers disguised as source files
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return false;
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return false;
  }
  // Reject null bytes in text/source files
  for (let i = 0; i < Math.min(buf.length, 4096); i++) {
    if (buf[i] === 0x00) return false;
  }
  return true;
};

export const validateStudentUploadedFile = (
  file: Express.Multer.File,
  maxSizeMb = 15,
  allowedExtensions?: string[]
): { ext: string; mimeType: string; sha256: string } => {
  const original = file.originalname || "";
  const ext = path.extname(original).toLowerCase();

  if (!ext || FORBIDDEN_EXTENSIONS.has(ext) || !ALL_PERMITTED_STUDENT_EXTENSIONS.has(ext)) {
    throw new ApiError(400, `File type "${ext || "unknown"}" is not permitted.`);
  }

  if (allowedExtensions && allowedExtensions.length > 0) {
    const normalizedAllowed = new Set(
      allowedExtensions.map((e) => (e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`))
    );
    if (!normalizedAllowed.has(ext)) {
      throw new ApiError(
        400,
        `File type "${ext}" is not allowed for this task. Allowed: ${Array.from(normalizedAllowed).join(", ")}`
      );
    }
  }

  const maxBytes = Math.min(maxSizeMb * 1024 * 1024, MAX_STUDENT_FILE_BYTES);
  if (!file.size || file.size > maxBytes) {
    throw new ApiError(400, `File "${original}" exceeds the maximum size of ${maxSizeMb}MB.`);
  }

  if (BINARY_EXTENSIONS.has(ext)) {
    if (!verifyBinaryMagicBytes(ext, file.buffer)) {
      throw new ApiError(
        400,
        `File "${original}" failed binary signature verification for ${ext.toUpperCase()}.`
      );
    }
  } else if (SOURCE_CODE_EXTENSIONS.has(ext)) {
    if (!verifySafeTextContent(file.buffer)) {
      throw new ApiError(400, `File "${original}" contains invalid binary content.`);
    }
  }

  const sha256 = crypto.createHash("sha256").update(file.buffer).digest("hex");
  return {
    ext,
    mimeType: file.mimetype || "application/octet-stream",
    sha256,
  };
};

export const saveStudentPrivateFile = (
  bucket: StudentStorageBucket,
  scopeFolder: string,
  file: Express.Multer.File,
  maxSizeMb = 15,
  allowedExtensions?: string[]
): IStoredFileMeta => {
  const { ext, mimeType, sha256 } = validateStudentUploadedFile(file, maxSizeMb, allowedExtensions);
  const safeScope = scopeFolder.replace(/[^a-zA-Z0-9_-]/g, "_");
  const bucketDir = getStudentBucketDir(bucket);
  const targetDir = path.resolve(bucketDir, safeScope);
  if (!targetDir.startsWith(bucketDir)) {
    throw new ApiError(400, "Invalid storage path.");
  }
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const fileId = crypto.randomBytes(12).toString("hex");
  const sanitized = sanitizeStudentFilename(file.originalname);
  const storedName = `${fileId}_${sanitized}`;
  const fullPath = path.resolve(targetDir, storedName);
  if (!fullPath.startsWith(targetDir)) {
    throw new ApiError(400, "Invalid file path.");
  }

  fs.writeFileSync(fullPath, file.buffer);
  const relativePath = path.join(bucket, safeScope, storedName);

  return {
    fileId,
    originalName: sanitized,
    storedName,
    relativePath,
    mimeType,
    sizeBytes: file.size,
    sha256,
    uploadedAt: new Date(),
  };
};

export const resolveStudentPrivateFilePath = (relativePath: string): string => {
  const root = getStudentPrivateStorageRoot();
  const full = path.resolve(root, relativePath);
  if (!full.startsWith(root) || !fs.existsSync(full)) {
    throw new ApiError(404, "Requested file not found in private storage.");
  }
  return full;
};

export const studentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_STUDENT_FILE_BYTES,
    files: 10,
  },
});
