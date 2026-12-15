"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recruitmentUploadMiddleware = exports.deleteJobPrivateStorage = exports.deletePrivateRecruitmentFile = exports.resolvePrivateRecruitmentFilePath = exports.savePrivateRecruitmentFile = exports.validateUploadedRecruitmentFile = exports.sanitizeOriginalFilename = exports.getPrivateRecruitmentRoot = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importDefault(require("multer"));
const api_error_js_1 = require("../utils/api-error.js");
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
const ALLOWED_MIME_BY_EXT = {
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
const getPrivateRecruitmentRoot = () => {
    const serverRoot = process.cwd().endsWith("server")
        ? process.cwd()
        : path_1.default.join(process.cwd(), "server");
    const dir = path_1.default.resolve(serverRoot, "private_storage", "recruitment");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getPrivateRecruitmentRoot = getPrivateRecruitmentRoot;
const verifyMagicBytes = (ext, buf) => {
    if (!buf || buf.length < 4) {
        return ext === ".txt" && buf.length > 0;
    }
    switch (ext) {
        case ".pdf":
            return buf.subarray(0, 5).toString("ascii") === "%PDF-";
        case ".doc":
            return (buf[0] === 0xd0 &&
                buf[1] === 0xcf &&
                buf[2] === 0x11 &&
                buf[3] === 0xe0);
        case ".docx":
            return (buf[0] === 0x50 &&
                buf[1] === 0x4b &&
                (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07));
        case ".png":
            return (buf[0] === 0x89 &&
                buf[1] === 0x50 &&
                buf[2] === 0x4e &&
                buf[3] === 0x47);
        case ".jpg":
        case ".jpeg":
            return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        case ".webp":
            return (buf.length >= 12 &&
                buf.subarray(0, 4).toString("ascii") === "RIFF" &&
                buf.subarray(8, 12).toString("ascii") === "WEBP");
        case ".txt": {
            // Ensure plain text does not contain NUL bytes (binary executable masquerade)
            return !buf.subarray(0, Math.min(buf.length, 1024)).includes(0x00);
        }
        default:
            return false;
    }
};
const sanitizeOriginalFilename = (name) => {
    const base = path_1.default.basename(name || "document");
    return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "document";
};
exports.sanitizeOriginalFilename = sanitizeOriginalFilename;
const validateUploadedRecruitmentFile = (file, field) => {
    const original = file.originalname || "";
    const ext = path_1.default.extname(original).toLowerCase();
    if (!ext || !SAFE_UPLOAD_EXTENSIONS.has(ext)) {
        throw new api_error_js_1.ApiError(400, `Invalid file extension for "${field.label}". Allowed formats: PDF, DOC, DOCX${field.type === "file_upload" ? ", PNG, JPG, WEBP, TXT" : ""}.`);
    }
    if (field.type === "resume_upload" && !RESUME_ONLY_EXTENSIONS.has(ext)) {
        throw new api_error_js_1.ApiError(400, `Resume "${field.label}" must be a PDF, DOC, or DOCX document.`);
    }
    const configuredTypes = field.validation?.allowedFileTypes;
    if (Array.isArray(configuredTypes) && configuredTypes.length > 0) {
        const normalizedAllowed = configuredTypes.map((t) => t.startsWith(".") ? t.toLowerCase() : `.${t.toLowerCase()}`);
        if (!normalizedAllowed.includes(ext)) {
            throw new api_error_js_1.ApiError(400, `File type "${ext}" is not permitted for "${field.label}". Allowed: ${normalizedAllowed.join(", ")}`);
        }
    }
    const maxMB = Math.min(Math.max(field.validation?.maxFileSizeMB || 10, 1), 15);
    if (file.size > maxMB * 1024 * 1024) {
        throw new api_error_js_1.ApiError(400, `File "${file.originalname}" exceeds the ${maxMB}MB limit for "${field.label}".`);
    }
    const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
    const actualMime = (file.mimetype || "").toLowerCase();
    if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
        throw new api_error_js_1.ApiError(400, `MIME type mismatch for "${file.originalname}" (${actualMime || "unknown"}).`);
    }
    if (!verifyMagicBytes(ext, file.buffer)) {
        throw new api_error_js_1.ApiError(400, `File "${file.originalname}" failed binary signature verification. Please upload a genuine ${ext.toUpperCase()} file.`);
    }
    return { ext, mimeType: actualMime || expectedMimes[0] || "application/octet-stream" };
};
exports.validateUploadedRecruitmentFile = validateUploadedRecruitmentFile;
const savePrivateRecruitmentFile = (jobId, file) => {
    const root = (0, exports.getPrivateRecruitmentRoot)();
    const safeJobFolder = String(jobId).replace(/[^a-zA-Z0-9_-]/g, "");
    const jobDir = path_1.default.resolve(root, safeJobFolder);
    if (!jobDir.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(400, "Invalid storage directory target");
    }
    if (!fs_1.default.existsSync(jobDir)) {
        fs_1.default.mkdirSync(jobDir, { recursive: true });
    }
    const fileId = crypto_1.default.randomUUID();
    const ext = path_1.default.extname(file.originalname || "").toLowerCase();
    const storedName = `${fileId}${ext}`;
    const targetPath = path_1.default.resolve(jobDir, storedName);
    if (!targetPath.startsWith(jobDir + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(400, "Invalid storage file path");
    }
    fs_1.default.writeFileSync(targetPath, file.buffer, { mode: 0o600 });
    return {
        fileId,
        originalName: (0, exports.sanitizeOriginalFilename)(file.originalname),
        storedName,
        relativePath: path_1.default.join(safeJobFolder, storedName),
        mimeType: file.mimetype,
        sizeBytes: file.size,
    };
};
exports.savePrivateRecruitmentFile = savePrivateRecruitmentFile;
const resolvePrivateRecruitmentFilePath = (relativePath) => {
    const root = (0, exports.getPrivateRecruitmentRoot)();
    const resolved = path_1.default.resolve(root, relativePath);
    if (!resolved.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(403, "Access denied: invalid file path");
    }
    return resolved;
};
exports.resolvePrivateRecruitmentFilePath = resolvePrivateRecruitmentFilePath;
const deletePrivateRecruitmentFile = (relativePath) => {
    if (!relativePath)
        return;
    try {
        const resolved = (0, exports.resolvePrivateRecruitmentFilePath)(relativePath);
        if (fs_1.default.existsSync(resolved)) {
            fs_1.default.unlinkSync(resolved);
        }
    }
    catch (err) {
        console.warn("Private recruitment file cleanup warning:", err);
    }
};
exports.deletePrivateRecruitmentFile = deletePrivateRecruitmentFile;
const deleteJobPrivateStorage = (jobId) => {
    try {
        const root = (0, exports.getPrivateRecruitmentRoot)();
        const safeJobFolder = String(jobId).replace(/[^a-zA-Z0-9_-]/g, "");
        const jobDir = path_1.default.resolve(root, safeJobFolder);
        if (jobDir.startsWith(root + path_1.default.sep) && fs_1.default.existsSync(jobDir)) {
            fs_1.default.rmSync(jobDir, { recursive: true, force: true });
        }
    }
    catch (err) {
        console.warn("Private job directory cleanup warning:", err);
    }
};
exports.deleteJobPrivateStorage = deleteJobPrivateStorage;
exports.recruitmentUploadMiddleware = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: 15 * 1024 * 1024, // hard ceiling 15MB per file
        files: 6,
        fields: 50,
    },
    fileFilter: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname || "").toLowerCase();
        if (!SAFE_UPLOAD_EXTENSIONS.has(ext)) {
            return cb(new api_error_js_1.ApiError(400, `Unsupported file type "${ext || "unknown"}". Only PDF, DOC, DOCX, PNG, JPG, WEBP, and TXT files are permitted.`));
        }
        cb(null, true);
    },
});
