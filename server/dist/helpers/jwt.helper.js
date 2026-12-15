"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyAccessToken = exports.generateRefreshToken = exports.generateAccessToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("[SECURITY CRITICAL] JWT_SECRET must be configured in production environment variables.");
        }
        return "nuvexora_dev_jwt_secret_key_minimum_32_characters_secure";
    }
    return secret;
};
const getRefreshSecret = () => {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("[SECURITY CRITICAL] JWT_REFRESH_SECRET must be configured in production environment variables.");
        }
        return "nuvexora_dev_refresh_secret_minimum_32_characters_secure";
    }
    return secret;
};
const generateAccessToken = (payload) => {
    const expiresIn = (process.env.JWT_EXPIRES_IN || "15m");
    return jsonwebtoken_1.default.sign(payload, getJwtSecret(), { expiresIn });
};
exports.generateAccessToken = generateAccessToken;
const generateRefreshToken = (payload) => {
    const expiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "7d");
    return jsonwebtoken_1.default.sign(payload, getRefreshSecret(), { expiresIn });
};
exports.generateRefreshToken = generateRefreshToken;
const verifyAccessToken = (token) => {
    return jsonwebtoken_1.default.verify(token, getJwtSecret());
};
exports.verifyAccessToken = verifyAccessToken;
