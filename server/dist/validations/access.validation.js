"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateEmployeeStatusSchema = exports.updateEmployeeAccessSchema = void 0;
const zod_1 = require("zod");
exports.updateEmployeeAccessSchema = zod_1.z.object({
    body: zod_1.z.object({
        pages: zod_1.z
            .array(zod_1.z.object({
            resourceKey: zod_1.z.string().min(1, "resourceKey is required"),
            allowedActions: zod_1.z.array(zod_1.z.string()).default([]),
            scope: zod_1.z.enum(["all", "assigned", "department", "own"]).optional(),
        }))
            .max(200),
    }),
});
exports.updateEmployeeStatusSchema = zod_1.z.object({
    body: zod_1.z.object({
        status: zod_1.z.enum(["active", "suspended", "deactivated"]),
    }),
});
