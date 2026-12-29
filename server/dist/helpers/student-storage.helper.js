"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.studentUploadMiddleware = exports.resolveStudentPrivateFilePath = exports.saveStudentPrivateFile = exports.validateStudentUploadedFile = exports.sanitizeStudentFilename = exports.getStudentBucketDir = exports.getStudentPrivateStorageRoot = exports.ALL_PERMITTED_STUDENT_EXTENSIONS = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importDefault(require("multer"));
const api_error_js_1 = require("../utils/api-error.js");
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
exports.ALL_PERMITTED_STUDENT_EXTENSIONS = new Set([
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
const getStudentPrivateStorageRoot = () => {
    const serverRoot = process.cwd().endsWith("server")
        ? process.cwd()
        : path_1.default.join(process.cwd(), "server");
    const dir = path_1.default.resolve(serverRoot, "private_storage", "student_portal");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getStudentPrivateStorageRoot = getStudentPrivateStorageRoot;
const getStudentBucketDir = (bucket) => {
    const dir = path_1.default.resolve((0, exports.getStudentPrivateStorageRoot)(), bucket);
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getStudentBucketDir = getStudentBucketDir;
const sanitizeStudentFilename = (name) => {
    const base = path_1.default.basename(name || "file");
    return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "file";
};
exports.sanitizeStudentFilename = sanitizeStudentFilename;
const verifyBinaryMagicBytes = (ext, buf) => {
    if (!buf || buf.length < 4)
        return false;
    switch (ext) {
        case ".pdf":
            return buf.subarray(0, 5).toString("ascii") === "%PDF-";
        case ".docx":
        case ".pptx":
        case ".zip":
            return (buf[0] === 0x50 &&
                buf[1] === 0x4b &&
                (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07));
        case ".png":
            return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        case ".jpg":
        case ".jpeg":
            return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        default:
            return false;
    }
};
const verifySafeTextContent = (buf) => {
    if (!buf)
        return false;
    // Reject MZ (PE executable) or ELF binary headers disguised as source files
    if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a)
        return false;
    if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
        return false;
    }
    // Reject null bytes in text/source files
    for (let i = 0; i < Math.min(buf.length, 4096); i++) {
        if (buf[i] === 0x00)
            return false;
    }
    return true;
};
const validateStudentUploadedFile = (file, maxSizeMb = 15, allowedExtensions) => {
    const original = file.originalname || "";
    const ext = path_1.default.extname(original).toLowerCase();
    if (!ext || FORBIDDEN_EXTENSIONS.has(ext) || !exports.ALL_PERMITTED_STUDENT_EXTENSIONS.has(ext)) {
        throw new api_error_js_1.ApiError(400, `File type "${ext || "unknown"}" is not permitted.`);
    }
    if (allowedExtensions && allowedExtensions.length > 0) {
        const normalizedAllowed = new Set(allowedExtensions.map((e) => (e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`)));
        if (!normalizedAllowed.has(ext)) {
            throw new api_error_js_1.ApiError(400, `File type "${ext}" is not allowed for this task. Allowed: ${Array.from(normalizedAllowed).join(", ")}`);
        }
    }
    const maxBytes = Math.min(maxSizeMb * 1024 * 1024, MAX_STUDENT_FILE_BYTES);
    if (!file.size || file.size > maxBytes) {
        throw new api_error_js_1.ApiError(400, `File "${original}" exceeds the maximum size of ${maxSizeMb}MB.`);
    }
    if (BINARY_EXTENSIONS.has(ext)) {
        if (!verifyBinaryMagicBytes(ext, file.buffer)) {
            throw new api_error_js_1.ApiError(400, `File "${original}" failed binary signature verification for ${ext.toUpperCase()}.`);
        }
    }
    else if (SOURCE_CODE_EXTENSIONS.has(ext)) {
        if (!verifySafeTextContent(file.buffer)) {
            throw new api_error_js_1.ApiError(400, `File "${original}" contains invalid binary content.`);
        }
    }
    const sha256 = crypto_1.default.createHash("sha256").update(file.buffer).digest("hex");
    return {
        ext,
        mimeType: file.mimetype || "application/octet-stream",
        sha256,
    };
};
exports.validateStudentUploadedFile = validateStudentUploadedFile;
const saveStudentPrivateFile = (bucket, scopeFolder, file, maxSizeMb = 15, allowedExtensions) => {
    const { ext, mimeType, sha256 } = (0, exports.validateStudentUploadedFile)(file, maxSizeMb, allowedExtensions);
    const safeScope = scopeFolder.replace(/[^a-zA-Z0-9_-]/g, "_");
    const bucketDir = (0, exports.getStudentBucketDir)(bucket);
    const targetDir = path_1.default.resolve(bucketDir, safeScope);
    if (!targetDir.startsWith(bucketDir)) {
        throw new api_error_js_1.ApiError(400, "Invalid storage path.");
    }
    if (!fs_1.default.existsSync(targetDir)) {
        fs_1.default.mkdirSync(targetDir, { recursive: true });
    }
    const fileId = crypto_1.default.randomBytes(12).toString("hex");
    const sanitized = (0, exports.sanitizeStudentFilename)(file.originalname);
    const storedName = `${fileId}_${sanitized}`;
    const fullPath = path_1.default.resolve(targetDir, storedName);
    if (!fullPath.startsWith(targetDir)) {
        throw new api_error_js_1.ApiError(400, "Invalid file path.");
    }
    fs_1.default.writeFileSync(fullPath, file.buffer);
    const relativePath = path_1.default.join(bucket, safeScope, storedName);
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
exports.saveStudentPrivateFile = saveStudentPrivateFile;
const resolveStudentPrivateFilePath = (relativePath) => {
    const root = (0, exports.getStudentPrivateStorageRoot)();
    const full = path_1.default.resolve(root, relativePath);
    if (!full.startsWith(root) || !fs_1.default.existsSync(full)) {
        throw new api_error_js_1.ApiError(404, "Requested file not found in private storage.");
    }
    return full;
};
exports.resolveStudentPrivateFilePath = resolveStudentPrivateFilePath;
exports.studentUploadMiddleware = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: MAX_STUDENT_FILE_BYTES,
        files: 10,
    },
});
