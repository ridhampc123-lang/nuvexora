"use strict";
/**
 * Centralized Security & Environment Validation Configuration
 * Enforces strict production requirements for CORS, JWT secrets, and MongoDB URIs.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isProductionEnv = isProductionEnv;
exports.normalizeOrigin = normalizeOrigin;
exports.getAllowedOrigins = getAllowedOrigins;
exports.isOriginAllowed = isOriginAllowed;
exports.getJwtAccessSecret = getJwtAccessSecret;
exports.getJwtRefreshSecret = getJwtRefreshSecret;
exports.getValidatedMongoUri = getValidatedMongoUri;
exports.redactMongoUri = redactMongoUri;
exports.validateProductionSecurityConfig = validateProductionSecurityConfig;
const MIN_SECRET_LENGTH = 32;
const DEV_JWT_ACCESS_FALLBACK = "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
const DEV_JWT_REFRESH_FALLBACK = "nuvexora_dev_refresh_secret_minimum_32_characters_secure";
const DEV_MONGO_URI_FALLBACK = "mongodb://127.0.0.1:27017/nuvexora_db";
function isProductionEnv() {
    return process.env.NODE_ENV === "production";
}
/**
 * Normalizes and validates a single origin URL.
 * Rejects wildcards (e.g. *.vercel.app) and non-http(s) schemes.
 */
function normalizeOrigin(rawOrigin) {
    const trimmed = rawOrigin.trim();
    if (!trimmed || trimmed.includes("*")) {
        return null;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return null;
        }
        return parsed.origin;
    }
    catch {
        return null;
    }
}
/**
 * Builds the exact CORS origin allowlist from CLIENT_URL, FRONTEND_URL, and ALLOWED_ORIGINS.
 * Throws in production if no valid origin is configured.
 */
function getAllowedOrigins() {
    const rawCandidates = [];
    if (process.env.CLIENT_URL) {
        rawCandidates.push(process.env.CLIENT_URL);
    }
    if (process.env.FRONTEND_URL) {
        rawCandidates.push(process.env.FRONTEND_URL);
    }
    if (process.env.ALLOWED_ORIGINS) {
        rawCandidates.push(...process.env.ALLOWED_ORIGINS.split(","));
    }
    const normalized = new Set();
    for (const candidate of rawCandidates) {
        const trimmed = candidate.trim();
        if (!trimmed)
            continue;
        const origin = normalizeOrigin(trimmed);
        if (!origin) {
            throw new Error(`[SECURITY CRITICAL] Invalid or wildcard CORS origin configured: "${trimmed}". Wildcards and malformed URLs are forbidden.`);
        }
        normalized.add(origin);
    }
    if (isProductionEnv() && normalized.size === 0) {
        throw new Error("[SECURITY CRITICAL] CLIENT_URL, FRONTEND_URL, or ALLOWED_ORIGINS must be configured with at least one valid origin in production.");
    }
    return Array.from(normalized);
}
/**
 * Evaluates whether a request Origin header is permitted by CORS policy.
 */
function isOriginAllowed(origin, allowlist) {
    // Allow server-to-server, curl, mobile apps, and health checks with no Origin header
    if (!origin) {
        return true;
    }
    const normalizedIncoming = normalizeOrigin(origin);
    if (!normalizedIncoming) {
        return false;
    }
    if (allowlist.includes(normalizedIncoming)) {
        return true;
    }
    // Only allow localhost/LAN origins in non-production environments
    if (!isProductionEnv()) {
        const isLocal = normalizedIncoming.startsWith("http://localhost:") ||
            normalizedIncoming === "http://localhost" ||
            normalizedIncoming.startsWith("http://127.0.0.1:") ||
            normalizedIncoming === "http://127.0.0.1" ||
            /^http:\/\/(192\.168|10|172\.(1[6-9]|2[0-9]|3[0-1]))\./.test(normalizedIncoming);
        if (isLocal) {
            return true;
        }
    }
    return false;
}
function validateSecretStrength(name, value) {
    const trimmed = value?.trim();
    if (!trimmed) {
        throw new Error(`[SECURITY CRITICAL] ${name} must be configured in production environment variables.`);
    }
    if (trimmed.length < MIN_SECRET_LENGTH) {
        throw new Error(`[SECURITY CRITICAL] ${name} must be at least ${MIN_SECRET_LENGTH} characters long in production.`);
    }
    if (trimmed.includes("generate_strong") ||
        trimmed.includes("your_") ||
        trimmed === DEV_JWT_ACCESS_FALLBACK ||
        trimmed === DEV_JWT_REFRESH_FALLBACK) {
        throw new Error(`[SECURITY CRITICAL] ${name} must not use a placeholder or development fallback secret.`);
    }
    return trimmed;
}
function getJwtAccessSecret() {
    if (isProductionEnv()) {
        const access = validateSecretStrength("JWT_SECRET", process.env.JWT_SECRET);
        const refresh = process.env.JWT_REFRESH_SECRET?.trim();
        if (refresh && access === refresh) {
            throw new Error("[SECURITY CRITICAL] JWT_SECRET and JWT_REFRESH_SECRET must be separate secrets.");
        }
        return access;
    }
    return process.env.JWT_SECRET?.trim() || DEV_JWT_ACCESS_FALLBACK;
}
function getJwtRefreshSecret() {
    if (isProductionEnv()) {
        const refresh = validateSecretStrength("JWT_REFRESH_SECRET", process.env.JWT_REFRESH_SECRET);
        const access = process.env.JWT_SECRET?.trim();
        if (access && access === refresh) {
            throw new Error("[SECURITY CRITICAL] JWT_SECRET and JWT_REFRESH_SECRET must be separate secrets.");
        }
        return refresh;
    }
    return process.env.JWT_REFRESH_SECRET?.trim() || DEV_JWT_REFRESH_FALLBACK;
}
/**
 * Validates and returns the MongoDB connection URI.
 * Never logs credentials. Fails in production if missing, malformed, or pointing to localhost.
 */
function getValidatedMongoUri() {
    const rawUri = process.env.MONGO_URI?.trim();
    if (isProductionEnv()) {
        if (!rawUri) {
            throw new Error("[SECURITY CRITICAL] MONGO_URI must be configured in production.");
        }
        if (!rawUri.startsWith("mongodb://") && !rawUri.startsWith("mongodb+srv://")) {
            throw new Error("[SECURITY CRITICAL] MONGO_URI has an invalid scheme. Expected mongodb:// or mongodb+srv://.");
        }
        if (/\/\/([^/@]+@)?(localhost|127\.0\.0\.1)(:|\/|$)/i.test(rawUri)) {
            throw new Error("[SECURITY CRITICAL] MONGO_URI cannot point to localhost/127.0.0.1 in production.");
        }
        return rawUri;
    }
    const devUri = rawUri || DEV_MONGO_URI_FALLBACK;
    if (!devUri.startsWith("mongodb://") && !devUri.startsWith("mongodb+srv://")) {
        throw new Error("[Database Error] MONGO_URI must start with mongodb:// or mongodb+srv://.");
    }
    return devUri;
}
/**
 * Redacts credentials from a MongoDB URI before any error logging.
 */
function redactMongoUri(uri) {
    return uri.replace(/\/\/([^/@]+)@/, "//***:***@");
}
/**
 * Fails fast on startup if any production security configuration is missing or invalid.
 */
function validateProductionSecurityConfig() {
    if (!isProductionEnv()) {
        return;
    }
    getAllowedOrigins();
    getJwtAccessSecret();
    getJwtRefreshSecret();
    getValidatedMongoUri();
}
