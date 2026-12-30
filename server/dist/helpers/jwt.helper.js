"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyRefreshToken = exports.verifyAccessToken = exports.generateRefreshToken = exports.generateAccessToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const security_config_js_1 = require("../config/security.config.js");
const generateAccessToken = (payload) => {
    const expiresIn = (process.env.JWT_EXPIRES_IN || "15m");
    return jsonwebtoken_1.default.sign(payload, (0, security_config_js_1.getJwtAccessSecret)(), { expiresIn });
};
exports.generateAccessToken = generateAccessToken;
const generateRefreshToken = (payload) => {
    const expiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "7d");
    return jsonwebtoken_1.default.sign(payload, (0, security_config_js_1.getJwtRefreshSecret)(), { expiresIn });
};
exports.generateRefreshToken = generateRefreshToken;
const verifyAccessToken = (token) => {
    return jsonwebtoken_1.default.verify(token, (0, security_config_js_1.getJwtAccessSecret)());
};
exports.verifyAccessToken = verifyAccessToken;
const verifyRefreshToken = (token) => {
    return jsonwebtoken_1.default.verify(token, (0, security_config_js_1.getJwtRefreshSecret)());
};
exports.verifyRefreshToken = verifyRefreshToken;
