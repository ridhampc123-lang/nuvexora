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
exports.StudentBatch = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const StudentBatchSchema = new mongoose_1.Schema({
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    courseId: { type: mongoose_1.Schema.Types.ObjectId, ref: "StudentCourse", required: true, index: true },
    mentorId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    timezone: { type: String, default: "Asia/Kolkata" },
    scheduleDays: [{ type: String, trim: true }],
    status: {
        type: String,
        enum: ["upcoming", "active", "completed", "archived"],
        default: "active",
        index: true,
    },
    maxCapacity: { type: Number, default: 50, min: 1 },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
StudentBatchSchema.index({ courseId: 1, status: 1 });
StudentBatchSchema.index({ mentorId: 1, status: 1 });
exports.StudentBatch = mongoose_1.default.model("StudentBatch", StudentBatchSchema);
