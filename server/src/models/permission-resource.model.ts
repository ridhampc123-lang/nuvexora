import mongoose, { Schema, Document } from "mongoose";

export interface IResourceAction {
  key: string;
  label: string;
  description?: string;
  permissionKey: string;
  isSensitive?: boolean;
}

export interface IPermissionResource extends Document {
  resourceKey: string;
  name: string;
  description: string;
  category: string;
  parentResource?: string | null;
  route: string;
  routePatterns: string[];
  employeeRoute: string;
  availableActions: IResourceAction[];
  requiredViewPermission: string;
  visibility: {
    showInAdminSidebar: boolean;
    showInEmployeePanel: boolean;
    icon: string;
    order: number;
  };
  isSuperAdminOnly: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ResourceActionSchema = new Schema<IResourceAction>(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    permissionKey: { type: String, required: true, trim: true },
    isSensitive: { type: Boolean, default: false },
  },
  { _id: false }
);

const PermissionResourceSchema = new Schema<IPermissionResource>(
  {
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
  },
  { timestamps: true }
);

export const PermissionResource = mongoose.model<IPermissionResource>(
  "PermissionResource",
  PermissionResourceSchema
);
