"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.certificateUploadMiddleware = exports.resolvePrivateCertificateFile = exports.saveIssuedCertificatePdf = exports.saveSupportingDocument = exports.validateSupportingDocument = exports.sanitizeFilename = exports.getPrivateIssuedCertsRoot = exports.getPrivateDocumentsRoot = exports.getPrivateCertificateRoot = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importDefault(require("multer"));
const api_error_js_1 = require("../utils/api-error.js");
const ALLOWED_DOC_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg"]);
const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10MB max
const ALLOWED_MIME_BY_EXT = {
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
const getPrivateCertificateRoot = () => {
    const serverRoot = process.cwd().endsWith("server")
        ? process.cwd()
        : path_1.default.join(process.cwd(), "server");
    const dir = path_1.default.resolve(serverRoot, "private_storage", "certificates");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getPrivateCertificateRoot = getPrivateCertificateRoot;
const getPrivateDocumentsRoot = () => {
    const dir = path_1.default.resolve((0, exports.getPrivateCertificateRoot)(), "documents");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getPrivateDocumentsRoot = getPrivateDocumentsRoot;
const getPrivateIssuedCertsRoot = () => {
    const dir = path_1.default.resolve((0, exports.getPrivateCertificateRoot)(), "issued");
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    return dir;
};
exports.getPrivateIssuedCertsRoot = getPrivateIssuedCertsRoot;
const verifyMagicBytes = (ext, buf) => {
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
        case ".png":
            return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
        case ".jpg":
        case ".jpeg":
            return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
        default:
            return false;
    }
};
const sanitizeFilename = (name) => {
    const base = path_1.default.basename(name || "document");
    return base.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 140) || "document";
};
exports.sanitizeFilename = sanitizeFilename;
const validateSupportingDocument = (file, maxSizeMb = 5, allowedExtensions) => {
    const original = file.originalname || "";
    const ext = path_1.default.extname(original).toLowerCase();
    const allowedSet = allowedExtensions && allowedExtensions.length > 0
        ? new Set(allowedExtensions.map((e) => (e.startsWith(".") ? e.toLowerCase() : `.${e.toLowerCase()}`)))
        : ALLOWED_DOC_EXTENSIONS;
    if (!ext || !allowedSet.has(ext) || !ALLOWED_DOC_EXTENSIONS.has(ext)) {
        throw new api_error_js_1.ApiError(400, `Unsupported document format (${ext || "unknown"}).`);
    }
    const maxBytes = Math.min(maxSizeMb * 1024 * 1024, MAX_DOC_SIZE_BYTES);
    if (!file.size || file.size > maxBytes) {
        throw new api_error_js_1.ApiError(400, `Supporting document must be ${maxSizeMb}MB or less.`);
    }
    const expectedMimes = ALLOWED_MIME_BY_EXT[ext] || [];
    const actualMime = (file.mimetype || "").toLowerCase();
    if (expectedMimes.length > 0 && !expectedMimes.includes(actualMime)) {
        throw new api_error_js_1.ApiError(400, `Invalid document MIME type (${actualMime || "unknown"}).`);
    }
    if (!verifyMagicBytes(ext, file.buffer)) {
        throw new api_error_js_1.ApiError(400, `Document failed binary signature verification. Please upload a valid ${ext.toUpperCase()} file.`);
    }
    return {
        ext,
        mimeType: actualMime || expectedMimes[0] || "application/octet-stream",
    };
};
exports.validateSupportingDocument = validateSupportingDocument;
const saveSupportingDocument = (applicationReference, fieldKey, file, maxSizeMb = 5, allowedExtensions) => {
    const validated = (0, exports.validateSupportingDocument)(file, maxSizeMb, allowedExtensions);
    const root = (0, exports.getPrivateDocumentsRoot)();
    const safeFolder = String(applicationReference).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeFolder) {
        throw new api_error_js_1.ApiError(400, "Invalid application reference for storage.");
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
    fs_1.default.writeFileSync(targetPath, file.buffer);
    return {
        key: fieldKey,
        fileId,
        originalName: (0, exports.sanitizeFilename)(file.originalname),
        storedName,
        relativePath: path_1.default.join("documents", safeFolder, storedName),
        mimeType: validated.mimeType,
        sizeBytes: file.size,
        uploadedAt: new Date(),
    };
};
exports.saveSupportingDocument = saveSupportingDocument;
const saveIssuedCertificatePdf = (certificateNumber, pdfBuffer, versionSuffix) => {
    const root = (0, exports.getPrivateIssuedCertsRoot)();
    const safeName = certificateNumber.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeName) {
        throw new api_error_js_1.ApiError(400, "Invalid certificate number for PDF storage.");
    }
    const safeSuffix = versionSuffix ? `-${versionSuffix.replace(/[^a-zA-Z0-9_-]/g, "")}` : "";
    const fileName = `${safeName}${safeSuffix}.pdf`;
    const targetPath = path_1.default.resolve(root, fileName);
    if (!targetPath.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(400, "Invalid certificate PDF target path.");
    }
    fs_1.default.writeFileSync(targetPath, pdfBuffer);
    const sha256 = crypto_1.default.createHash("sha256").update(pdfBuffer).digest("hex");
    return {
        relativePath: path_1.default.join("issued", fileName),
        fileName,
        sizeBytes: pdfBuffer.length,
        sha256,
        absolutePath: targetPath,
    };
};
exports.saveIssuedCertificatePdf = saveIssuedCertificatePdf;
const resolvePrivateCertificateFile = (relativePath) => {
    const root = (0, exports.getPrivateCertificateRoot)();
    const resolved = path_1.default.resolve(root, relativePath);
    if (!resolved.startsWith(root + path_1.default.sep)) {
        throw new api_error_js_1.ApiError(403, "Access denied to requested file path.");
    }
    if (!fs_1.default.existsSync(resolved)) {
        throw new api_error_js_1.ApiError(404, "Requested certificate file not found on storage.");
    }
    return resolved;
};
exports.resolvePrivateCertificateFile = resolvePrivateCertificateFile;
exports.certificateUploadMiddleware = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: {
        fileSize: MAX_DOC_SIZE_BYTES,
        files: 6,
    },
});
