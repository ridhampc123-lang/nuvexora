"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.careerAssistanceUploadMiddleware = exports.deleteCareerAssistanceFolder = exports.deletePrivateCareerAssistanceResume = exports.resolvePrivateCareerAssistanceResumePath = exports.savePrivateCareerAssistanceResume = exports.validateCareerAssistanceResume = exports.sanitizeResumeFilename = exports.getPrivateCareerAssistanceRoot = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importDefault(require("multer"));
const api_error_js_1 = require("../utils/api-error.js");
const RESUME_ONLY_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);
const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5MB strict limit
const ALLOWED_MIME_BY_EXT = {
    ".pdf": ["application/pdf"],
    ".doc": ["application/msword", "application/octet-stream"],
    ".docx": [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
        "application/octet-stream",
    ],
};
const getPrivateCareerAssistanceRoot = () => {
    const serverRoot = process.cwd().endsWith("server")
        ? process.cwd()
        : path_1.default.join(process.cwd(), "server");
    const dir = path_1.default.resolve(serverRoot, "private_storage", "career_assistance");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getPrivateCareerAssistanceRoot = getPrivateCareerAssistanceRoot;
const verifyResumeMagicBytes = (ext, buf) => {
    if (!buf || buf.length < 4)
        return false;
    switch (ext) {
        case ".pdf":
            return buf.subarray(0, 5).toString("ascii") === "%PDF-";
        case ".doc":
            return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
        case ".docx":
            return (buf[0] === 0x50 &&
                buf[1] === 0x4b &&
                (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07));
        default:
            return false;
    }
};
const sanitizeResumeFilename = (name) => {
    const base = path_1.default.basename(name || "resume");
    return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "resume";
};
exports.sanitizeResumeFilename = sanitizeResumeFilename;
const validateCareerAssistanceResume = (file) => {
    const original = file.originalname || "";
    const ext = path_1.default.extname(original).toLowerCase();
    if (!ext || !RESUME_ONLY_EXTENSIONS.has(ext)) {
        throw new api_error_js_1.ApiError(400, "Resume must be a PDF, DOC, or DOCX file.");
    }
    if (!file.size || file.size > MAX_RESUME_SIZE_BYTES) {
        throw new api_error_js_1.ApiError(400, "Resume file size must be 5MB or less.");
    }
    const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
    const actualMime = (file.mimetype || "").toLowerCase();
    if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
        throw new api_error_js_1.ApiError(400, `Invalid resume MIME type (${actualMime || "unknown"}).`);
    }
    if (!verifyResumeMagicBytes(ext, file.buffer)) {
        throw new api_error_js_1.ApiError(400, `Resume failed binary signature verification. Please upload a valid ${ext.toUpperCase()} document.`);
    }
    return {
        ext,
        mimeType: actualMime || expectedMimes[0] || "application/octet-stream",
    };
};
exports.validateCareerAssistanceResume = validateCareerAssistanceResume;
const savePrivateCareerAssistanceResume = (registrationReference, file) => {
    const validated = (0, exports.validateCareerAssistanceResume)(file);
    const root = (0, exports.getPrivateCareerAssistanceRoot)();
    const safeFolder = String(registrationReference).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeFolder) {
        throw new api_error_js_1.ApiError(400, "Invalid registration reference for storage.");
    }
    const folderDir = path_1.default.resolve(root, safeFolder);
    if (!folderDir.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(400, "Invalid storage directory target.");
    }
    if (!fs_1.default.existsSync(folderDir)) {
        fs_1.default.mkdirSync(folderDir, { recursive: true });
    }
    const fileId = crypto_1.default.randomUUID();
    const storedName = `${fileId}${validated.ext}`;
    const targetPath = path_1.default.resolve(folderDir, storedName);
    if (!targetPath.startsWith(folderDir + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(400, "Invalid storage file target.");
    }
    fs_1.default.writeFileSync(targetPath, file.buffer, { mode: 0o600 });
    return {
        fileId,
        originalName: (0, exports.sanitizeResumeFilename)(file.originalname),
        storedName,
        relativePath: path_1.default.join(safeFolder, storedName),
        mimeType: validated.mimeType,
        sizeBytes: file.size,
        uploadedAt: new Date(),
    };
};
exports.savePrivateCareerAssistanceResume = savePrivateCareerAssistanceResume;
const resolvePrivateCareerAssistanceResumePath = (relativePath) => {
    const root = (0, exports.getPrivateCareerAssistanceRoot)();
    const resolved = path_1.default.resolve(root, relativePath);
    if (!resolved.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(403, "Access denied: invalid resume path.");
    }
    return resolved;
};
exports.resolvePrivateCareerAssistanceResumePath = resolvePrivateCareerAssistanceResumePath;
const deletePrivateCareerAssistanceResume = (relativePath) => {
    if (!relativePath)
        return;
    try {
        const resolved = (0, exports.resolvePrivateCareerAssistanceResumePath)(relativePath);
        if (fs_1.default.existsSync(resolved)) {
            fs_1.default.unlinkSync(resolved);
        }
    }
    catch (err) {
        console.warn("Career Assistance resume cleanup warning:", err);
    }
};
exports.deletePrivateCareerAssistanceResume = deletePrivateCareerAssistanceResume;
const deleteCareerAssistanceFolder = (registrationReference) => {
    try {
        const root = (0, exports.getPrivateCareerAssistanceRoot)();
        const safeFolder = String(registrationReference).replace(/[^a-zA-Z0-9_-]/g, "");
        if (!safeFolder)
            return;
        const folderDir = path_1.default.resolve(root, safeFolder);
        if (folderDir.startsWith(root + path_1.default.sep) && fs_1.default.existsSync(folderDir)) {
            fs_1.default.rmSync(folderDir, { recursive: true, force: true });
        }
    }
    catch (err) {
        console.warn("Career Assistance folder cleanup warning:", err);
    }
};
exports.deleteCareerAssistanceFolder = deleteCareerAssistanceFolder;
exports.careerAssistanceUploadMiddleware = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: MAX_RESUME_SIZE_BYTES,
        files: 1,
        fields: 35,
    },
    fileFilter: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname || "").toLowerCase();
        if (!RESUME_ONLY_EXTENSIONS.has(ext)) {
            return cb(new api_error_js_1.ApiError(400, "Only PDF, DOC, and DOCX resume files are allowed."));
        }
        cb(null, true);
    },
});
