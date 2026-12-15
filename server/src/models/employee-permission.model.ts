import mongoose, { Schema, Document } from "mongoose";

export type ResourceScope = "all" | "assigned" | "department" | "own";

export interface IEmployeePermission extends Document {
  employeeId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  resourceKey: string;
  allowedActions: string[];
  scope: ResourceScope;
  assignedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeePermissionSchema = new Schema<IEmployeePermission>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    resourceKey: { type: String, required: true, lowercase: true, trim: true, index: true },
    allowedActions: [{ type: String, trim: true }],
    scope: {
      type: String,
      enum: ["all", "assigned", "department", "own"],
      default: "assigned",
    },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

// Strictly prevent duplicate permission records for the same employee and resource
EmployeePermissionSchema.index({ employeeId: 1, resourceKey: 1 }, { unique: true });

export const EmployeePermission = mongoose.model<IEmployeePermission>(
  "EmployeePermission",
  EmployeePermissionSchema
);
