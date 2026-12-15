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
exports.PermissionResource = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const ResourceActionSchema = new mongoose_1.Schema({
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    permissionKey: { type: String, required: true, trim: true },
    isSensitive: { type: Boolean, default: false },
}, { _id: false });
const PermissionResourceSchema = new mongoose_1.Schema({
    resourceKey: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, required: true, trim: true },
    parentResource: { type: String, default: null },
    route: { type: String, required: true, trim: true },
    routePatterns: [{ type: String, trim: true }],
    employeeRoute: { type: String, required: true, trim: true },
    availableActions: [ResourceActionSchema],
    requiredViewPermission: { type: String, required: true, trim: true },
    visibility: {
        showInAdminSidebar: { type: Boolean, default: true },
        showInEmployeePanel: { type: Boolean, default: true },
        icon: { type: String, default: "Layers" },
        order: { type: Number, default: 100 },
    },
    isSuperAdminOnly: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });
exports.PermissionResource = mongoose_1.default.model("PermissionResource", PermissionResourceSchema);
