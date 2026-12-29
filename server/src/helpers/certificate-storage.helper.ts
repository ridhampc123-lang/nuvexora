import path from "path";
import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import { ApiError } from "../utils/api-error.js";

const ALLOWED_DOC_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg"]);
const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10MB max

const ALLOWED_MIME_BY_EXT: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
};

export const getPrivateCertificateRoot = (): string => {
  const serverRoot = process.cwd().endsWith("server")
    ? process.cwd()
    : path.join(process.cwd(), "server");
  const dir = path.resolve(serverRoot, "private_storage", "certificates");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

export const getPrivateDocumentsRoot = (): string => {
  const dir = path.resolve(getPrivateCertificateRoot(), "documents");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

export const getPrivateIssuedCertsRoot = (): string => {
  const dir = path.resolve(getPrivateCertificateRoot(), "issued");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

const verifyMagicBytes = (ext: string, buf: Buffer): boolean => {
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
    case ".png":
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    case ".jpg":
    case ".jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    default:
      return false;
  }
};

export const sanitizeFilename = (name: string): string => {
  const base = path.basename(name || "document");
  return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "document";
};

export const validateSupportingDocument = (
  file: Express.Multer.File,
  maxSizeMb = 5,
  allowedExtensions?: string[]
): { ext: string; mimeType: string } => {
  const original = file.originalname || "";
  const ext = path.extname(original).toLowerCase();

  const allowedSet =
    allowedExtensions && allowedExtensions.length > 0
      ? new Set(allowedExtensions.map((e) => (e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`)))
      : ALLOWED_DOC_EXTENSIONS;

  if (!ext || !allowedSet.has(ext) || !ALLOWED_DOC_EXTENSIONS.has(ext)) {
    throw new ApiError(400, `Unsupported document format (${ext || "unknown"}).`);
  }

  const maxBytes = Math.min(maxSizeMb * 1024 * 1024, MAX_DOC_SIZE_BYTES);
  if (!file.size || file.size > maxBytes) {
    throw new ApiError(400, `Supporting document must be ${maxSizeMb}MB or less.`);
  }

  const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
  const actualMime = (file.mimetype || "").toLowerCase();
  if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
    throw new ApiError(400, `Invalid document MIME type (${actualMime || "unknown"}).`);
  }

  if (!verifyMagicBytes(ext, file.buffer)) {
    throw new ApiError(
      400,
      `Document failed binary signature verification. Please upload a valid ${ext.toUpperCase()} file.`
    );
  }

  return {
    ext,
    mimeType: actualMime || expectedMimes[0] || "application/octet-stream",
  };
};

export const saveSupportingDocument = (
  applicationReference: string,
  fieldKey: string,
  file: Express.Multer.File,
  maxSizeMb = 5,
  allowedExtensions?: string[]
) => {
  const validated = validateSupportingDocument(file, maxSizeMb, allowedExtensions);
  const root = getPrivateDocumentsRoot();
  const safeFolder = String(applicationReference).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeFolder) {
    throw new ApiError(400, "Invalid application reference for storage.");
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

  fs.writeFileSync(targetPath, file.buffer);

  return {
    key: fieldKey,
    fileId,
    originalName: sanitizeFilename(file.originalname),
    storedName,
    relativePath: path.join("documents", safeFolder, storedName),
    mimeType: validated.mimeType,
    sizeBytes: file.size,
    uploadedAt: new Date(),
  };
};

export const saveIssuedCertificatePdf = (
  certificateNumber: string,
  pdfBuffer: Buffer,
  versionSuffix?: string
): {
  relativePath: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  absolutePath: string;
} => {
  const root = getPrivateIssuedCertsRoot();
  const safeName = certificateNumber.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeName) {
    throw new ApiError(400, "Invalid certificate number for PDF storage.");
  }

  const safeSuffix = versionSuffix ? `-${versionSuffix.replace(/[^a-zA-Z0-9_-]/g, "")}` : "";
  const fileName = `${safeName}${safeSuffix}.pdf`;
  const targetPath = path.resolve(root, fileName);
  if (!targetPath.startsWith(root + path.sep)) {
    throw new ApiError(400, "Invalid certificate PDF target path.");
  }

  fs.writeFileSync(targetPath, pdfBuffer);
  const sha256 = crypto.createHash("sha256").update(pdfBuffer).digest("hex");

  return {
    relativePath: path.join("issued", fileName),
    fileName,
    sizeBytes: pdfBuffer.length,
    sha256,
    absolutePath: targetPath,
  };
};

export const resolvePrivateCertificateFile = (relativePath: string): string => {
  const root = getPrivateCertificateRoot();
  const resolved = path.resolve(root, relativePath);
  if (!resolved.startsWith(root + path.sep)) {
    throw new ApiError(403, "Access denied to requested file path.");
  }
  if (!fs.existsSync(resolved)) {
    throw new ApiError(404, "Requested certificate file not found on storage.");
  }
  return resolved;
};

export const certificateUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOC_SIZE_BYTES,
    files: 6,
  },
});
