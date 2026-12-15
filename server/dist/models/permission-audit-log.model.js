"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermissionAuditLog = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const PermissionAuditLogSchema = new mongoose_1.Schema({
    employeeId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    targetUserId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    adminId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    adminName: { type: String, default: "" },
    adminEmail: { type: String, default: "" },
    action: {
        type: String,
        enum: ["GRANT_PAGE", "REVOKE_PAGE", "UPDATE_ACTIONS", "BULK_UPDATE", "RESET_ACCESS", "STATUS_CHANGE"],
        required: true,
    },
    resourceKey: { type: String, required: true, trim: true },
    resourceName: { type: String, default: "" },
    previousPermissions: { type: mongoose_1.Schema.Types.Mixed, default: null },
    newPermissions: { type: mongoose_1.Schema.Types.Mixed, default: null },
    revision: { type: Number, default: 1 },
    ipAddress: { type: String, default: "127.0.0.1" },
    userAgent: { type: String, default: "Unknown" },
    timestamp: { type: Date, default: Date.now, immutable: true },
}, { timestamps: false });
PermissionAuditLogSchema.index({ employeeId: 1, timestamp: -1 });
exports.PermissionAuditLog = mongoose_1.default.model("PermissionAuditLog", PermissionAuditLogSchema);
