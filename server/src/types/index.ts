import { Request } from "express";

export interface IUserPayload {
  userId: string;
  email: string;
  name?: string;
  role: string;
  permissions?: string[];
  employeeId?: string;
  permissionRevision?: number;
  resourceScopes?: Record<string, string>;
}

export interface AuthenticatedRequest extends Request {
  user?: IUserPayload;
}
