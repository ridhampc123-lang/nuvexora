export interface ResourceActionItem {
  key: string;
  label: string;
  description?: string;
  permissionKey: string;
  isSensitive?: boolean;
}

export interface PermissionResourceItem {
  _id?: string;
  resourceKey: string;
  name: string;
  description: string;
  category: string;
  parentResource?: string | null;
  route: string;
  routePatterns: string[];
  employeeRoute: string;
  availableActions: ResourceActionItem[];
  requiredViewPermission: string;
  visibility: {
    showInAdminSidebar: boolean;
    showInEmployeePanel: boolean;
    icon: string;
    order: number;
  };
  isSuperAdminOnly: boolean;
  isActive: boolean;
}

export interface EmployeePermissionItem {
  _id?: string;
  employeeId: string;
  resourceKey: string;
  allowedActions: string[];
  scope: "all" | "assigned" | "department" | "own";
  assignedBy?: string;
  updatedAt?: string;
}

export interface PermissionAuditLogItem {
  _id: string;
  employeeId: string;
  adminId: string;
  adminName?: string;
  adminEmail?: string;
  action: "GRANT_PAGE" | "REVOKE_PAGE" | "UPDATE_ACTIONS" | "BULK_UPDATE" | "RESET_ACCESS" | "STATUS_CHANGE";
  resourceKey: string;
  resourceName?: string;
  previousPermissions: any;
  newPermissions: any;
  revision: number;
  ipAddress?: string;
  timestamp: string;
}

export interface EmployeeAccessProfileResponse {
  employee: any & {
    accountStatus: "active" | "suspended" | "deactivated";
    linkedUser?: {
      _id: string;
      name: string;
      email: string;
      role: string;
      status: string;
    } | null;
  };
  resources: PermissionResourceItem[];
  permissions: EmployeePermissionItem[];
  summary: {
    assignedPagesCount: number;
    totalActionsCount: number;
    revision: number;
    lastPermissionUpdate: string | null;
  };
  auditHistory: PermissionAuditLogItem[];
}

export interface AuthorizedResourceNavItem {
  resourceKey: string;
  name: string;
  description: string;
  category: string;
  parentResource?: string | null;
  route: string;
  routePatterns: string[];
  employeeRoute: string;
  requiredViewPermission: string;
  allowedActions: string[];
  scope: "all" | "assigned" | "department" | "own";
  visibility: {
    showInAdminSidebar: boolean;
    showInEmployeePanel: boolean;
    icon: string;
    order: number;
  };
  isSuperAdminOnly: boolean;
}

export interface LivePortalAccessResponse {
  user: {
    userId: string;
    name?: string;
    email: string;
    role: string;
  };
  employee: {
    _id: string;
    employeeId: string;
    name: string;
    email: string;
    department: string;
    designation: string;
    employmentType: string;
    status: string;
    lastPermissionUpdate?: string;
  } | null;
  revision: number;
  permissions: string[];
  resourceScopes: Record<string, string>;
  authorizedResources: AuthorizedResourceNavItem[];
}
