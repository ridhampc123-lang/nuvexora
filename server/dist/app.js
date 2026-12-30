"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const morgan_1 = __importDefault(require("morgan"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const express_rate_limit_1 = require("express-rate-limit");
const index_js_1 = __importDefault(require("./routes/index.js"));
const error_middleware_js_1 = require("./middleware/error.middleware.js");
const api_error_js_1 = require("./utils/api-error.js");
const security_config_js_1 = require("./config/security.config.js");
function createApp() {
    const app = (0, express_1.default)();
    const allowedOrigins = (0, security_config_js_1.getAllowedOrigins)();
    // Trust Render / reverse proxy for accurate client IP & rate-limiting
    app.set("trust proxy", 1);
    // Security & Optimization Middlewares
    app.use((0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: "cross-origin" },
    }));
    app.use((0, compression_1.default)());
    app.use((0, cors_1.default)({
        origin: (origin, callback) => {
            if ((0, security_config_js_1.isOriginAllowed)(origin, allowedOrigins)) {
                return callback(null, true);
            }
            return callback(new api_error_js_1.ApiError(403, "Not allowed by CORS"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
        optionsSuccessStatus: 204,
    }));
    // Rate Limiter: generous limit in development/admin usage; strict limits remain on public endpoints
    const limiter = (0, express_rate_limit_1.rateLimit)({
        windowMs: 15 * 60 * 1000,
        max: (0, security_config_js_1.isProductionEnv)() ? 500 : 2000,
        standardHeaders: true,
        legacyHeaders: false,
        skip: (req) => req.originalUrl.includes("/webhook/razorpay") ||
            !(0, security_config_js_1.isProductionEnv)(),
        message: { success: false, statusCode: 429, message: "Too many requests, please try again later." },
    });
    app.use("/api/", limiter);
    // Logging & Body Parsers
    app.use((0, morgan_1.default)((0, security_config_js_1.isProductionEnv)() ? "combined" : "dev"));
    app.use(express_1.default.json({
        limit: "2mb",
        verify: (req, _res, buf) => {
            if (req.originalUrl && req.originalUrl.includes("/webhook/razorpay")) {
                req.rawBody = buf;
            }
        },
    }));
    app.use(express_1.default.urlencoded({ extended: true, limit: "2mb" }));
    app.use((0, cookie_parser_1.default)());
    // Base Health Check
    app.get("/", (_req, res) => {
        res.status(200).json({
            message: "Softverra Technologies Enterprise API Engine v1.0",
            documentation: "/api/v1/health",
        });
    });
    // Static Uploads Directory
    const uploadsDir = path_1.default.resolve(process.cwd().endsWith("server") ? process.cwd() : path_1.default.join(process.cwd(), "server"), "public", "uploads");
    if (!fs_1.default.existsSync(uploadsDir)) {
        fs_1.default.mkdirSync(uploadsDir, { recursive: true });
    }
    app.use("/uploads", express_1.default.static(uploadsDir));
    // Also support legacy/relative uploads if any files are placed in root public/uploads
    const fallbackUploadsDir = path_1.default.resolve(process.cwd(), "public", "uploads");
    if (fallbackUploadsDir !== uploadsDir && fs_1.default.existsSync(fallbackUploadsDir)) {
        app.use("/uploads", express_1.default.static(fallbackUploadsDir));
    }
    // API Routes
    app.use("/api/v1", index_js_1.default);
    // 404 Handler
    app.use("*", (_req, _res, next) => {
        next(new api_error_js_1.ApiError(404, "Requested API route not found"));
    });
    // Global Error Handler
    app.use(error_middleware_js_1.errorHandler);
    return app;
}
const app = createApp();
exports.app = app;
