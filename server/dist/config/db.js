"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const security_config_js_1 = require("./security.config.js");
const connectDB = async () => {
    const mongoUri = (0, security_config_js_1.getValidatedMongoUri)();
    try {
        const conn = await mongoose_1.default.connect(mongoUri);
        console.log(`[MongoDB] Connected: ${conn.connection.host} / ${conn.connection.name}`);
    }
    catch (error) {
        console.error(`[MongoDB Error] Failed to connect to ${(0, security_config_js_1.redactMongoUri)(mongoUri)}:`, error?.message || "Connection error");
        process.exit(1);
    }
};
exports.connectDB = connectDB;
