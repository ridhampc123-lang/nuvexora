import mongoose, { Schema, Document } from "mongoose";

export interface IPermissionRevision extends Document {
  employeeId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  revision: number;
  lastUpdatedBy?: mongoose.Types.ObjectId;
  updatedAt: Date;
}

const PermissionRevisionSchema = new Schema<IPermissionRevision>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee", required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
    revision: { type: Number, required: true, default: 1, min: 1 },
    lastUpdatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const PermissionRevision = mongoose.model<IPermissionRevision>(
  "PermissionRevision",
  PermissionRevisionSchema
);
