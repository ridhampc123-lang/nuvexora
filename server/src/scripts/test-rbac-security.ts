import dotenv from "dotenv";
dotenv.config();

import assert from "assert";
import http from "http";
import mongoose from "mongoose";
import { app } from "../app.js";
import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";
import { Employee } from "../models/employee.model.js";
import { Project } from "../models/project.model.js";
import { Task } from "../models/task.model.js";
import { ClientAccount } from "../models/client.model.js";
import { Media } from "../models/media.model.js";
import { EmployeePermission } from "../models/employee-permission.model.js";
import { PermissionRevision } from "../models/permission-revision.model.js";
import { PermissionAuditLog } from "../models/permission-audit-log.model.js";
import { RefreshToken } from "../models/refresh-token.model.js";
import { generateAccessToken, generateRefreshToken } from "../helpers/jwt.helper.js";
import {
  PERMISSION_RESOURCE_REGISTRY,
  syncPermissionRegistryToDB,
  validatePermissionRegistry,
} from "../registry/permission-registry.js";

async function requestJson(
  baseUrl: string,
  method: string,
  path: string,
  token?: string,
  body?: any
): Promise<{ status: number; data: any; headers: Headers }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data, headers: res.headers };
}

async function runTests() {
  await connectDB();
  await syncPermissionRegistryToDB();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  const ts = Date.now();
  const createdIds: {
    users: string[];
    employees: string[];
    projects: string[];
    tasks: string[];
    clients: string[];
    media: string[];
  } = { users: [], employees: [], projects: [], tasks: [], clients: [], media: [] };

  try {
    console.log("🧪 Setting up isolated RBAC security test fixtures...");

    // Create Super Admin, Employee A, Employee B
    const superAdmin = await User.create({
      name: "Test Super Admin",
      email: `test.sa.${ts}@softverra.test`,
      password: "Password@123!",
      role: "SUPER_ADMIN",
      status: "active",
    });
    createdIds.users.push(superAdmin._id.toString());

    const empAUser = await User.create({
      name: "Employee Alpha",
      email: `emp.a.${ts}@softverra.test`,
      password: "Password@123!",
      role: "EMPLOYEE",
      status: "active",
    });
    const empBUser = await User.create({
      name: "Employee Beta",
      email: `emp.b.${ts}@softverra.test`,
      password: "Password@123!",
      role: "EMPLOYEE",
      status: "active",
    });
    createdIds.users.push(empAUser._id.toString(), empBUser._id.toString());

    const testClient = await ClientAccount.create({
      companyName: `TestClient-${ts}`,
      ownerName: "Owner",
      email: `client.${ts}@softverra.test`,
      industry: "Technology",
      status: "active",
    });
    createdIds.clients.push(testClient._id.toString());

    const projAssigned = await Project.create({
      title: `Assigned Project ${ts}`,
      clientId: testClient._id,
      category: "Engineering",
      status: "in_development",
    });
    const projUnassigned = await Project.create({
      title: `Confidential Project ${ts}`,
      clientId: testClient._id,
      category: "FinTech",
      status: "discovery",
    });
    createdIds.projects.push(projAssigned._id.toString(), projUnassigned._id.toString());

    const taskAssignedToA = await Task.create({
      projectId: projAssigned._id,
      title: `Task For Alpha ${ts}`,
      assignedTo: empAUser._id,
      status: "todo",
    });
    const taskAssignedToB = await Task.create({
      projectId: projUnassigned._id,
      title: `Task For Beta ${ts}`,
      assignedTo: empBUser._id,
      status: "todo",
    });
    createdIds.tasks.push(taskAssignedToA._id.toString(), taskAssignedToB._id.toString());

    const empA = await Employee.create({
      userId: empAUser._id,
      employeeId: `EMP-A-${ts}`,
      name: "Employee Alpha",
      email: empAUser.email,
      department: "Talent",
      role: "EMPLOYEE",
      designation: "Recruiter",
      salary: 95000,
      emergencyContact: "999-000-1111",
      notes: "Confidential HR note",
      assignedProjects: [projAssigned._id],
      status: "active",
    });
    const empB = await Employee.create({
      userId: empBUser._id,
      employeeId: `EMP-B-${ts}`,
      name: "Employee Beta",
      email: empBUser.email,
      department: "Engineering",
      role: "DEVELOPER",
      designation: "Backend Engineer",
      salary: 120000,
      assignedProjects: [projUnassigned._id],
      status: "active",
    });
    createdIds.employees.push(empA._id.toString(), empB._id.toString());

    const restrictedMedia = await Media.create({
      filename: `secret-board-deck-${ts}.pdf`,
      publicId: `secret-${ts}`,
      url: "data:text/plain;base64,c2VjcmV0",
      secureUrl: "data:text/plain;base64,c2VjcmV0",
      format: "pdf",
      bytes: 1024,
      folder: "Softverra/private-board",
      uploadedBy: superAdmin._id,
    });
    createdIds.media.push(restrictedMedia._id.toString());

    const saToken = generateAccessToken({ userId: superAdmin._id.toString(), email: superAdmin.email, role: "SUPER_ADMIN" });
    const empAToken = generateAccessToken({ userId: empAUser._id.toString(), email: empAUser.email, role: "EMPLOYEE" });
    const empBToken = generateAccessToken({ userId: empBUser._id.toString(), email: empBUser.email, role: "DEVELOPER" });

    const empARefresh = generateRefreshToken({ userId: empAUser._id.toString() });
    await RefreshToken.create({
      userId: empAUser._id,
      token: empARefresh,
      expiresAt: new Date(Date.now() + 86400000),
    });

    // 1. Super Admin can access all authorized Admin Panel endpoints
    const saMetrics = await requestJson(baseUrl, "GET", "/admin/metrics", saToken);
    assert.strictEqual(saMetrics.status, 200, "Scenario 1 failed: SA metrics should be 200");

    // 2. Super Admin can open any employee profile & dynamic resources
    const saResources = await requestJson(baseUrl, "GET", "/admin/access/resources", saToken);
    assert.strictEqual(saResources.status, 200, "Scenario 16 failed: dynamic resources endpoint should be 200");
    assert(saResources.data.data.length >= 30, "Registry must dynamically return all modules");

    const saEmpProfile = await requestJson(baseUrl, "GET", `/admin/employees/${empA._id}/access`, saToken);
    assert.strictEqual(saEmpProfile.status, 200, "Scenario 2 failed: SA should open employee access profile");

    // 17. New / unassigned modules are denied by default
    const empAInitAccess = await requestJson(baseUrl, "GET", "/employee/access/me", empAToken);
    assert.strictEqual(empAInitAccess.status, 200);
    assert.strictEqual(empAInitAccess.data.data.authorizedResources.length, 0, "Scenario 17 failed: New employee must have 0 access by default");

    // 3. Super Admin grants ONLY Recruitment (view-only) to Employee Alpha
    const grantRes = await requestJson(baseUrl, "PUT", `/admin/employees/${empA._id}/access`, saToken, {
      pages: [{ resourceKey: "recruitment", allowedActions: ["recruitment.view"], scope: "assigned" }],
    });
    assert.strictEqual(grantRes.status, 200, "Scenario 3 failed");

    // 4 & 5. Employee Alpha sees ONLY Recruitment in navigation
    const empAAccessAfterGrant = await requestJson(baseUrl, "GET", "/employee/access/me", empAToken);
    assert.strictEqual(empAAccessAfterGrant.status, 200);
    assert.deepStrictEqual(
      empAAccessAfterGrant.data.data.authorizedResources.map((r: any) => r.resourceKey),
      ["recruitment"],
      "Scenario 4/5 failed: Employee Alpha must see ONLY recruitment"
    );

    // 6 & 7. Employee Alpha cannot call unauthorized backend APIs (invoices, users, settings, projects)
    const invRes = await requestJson(baseUrl, "GET", "/admin/invoices", empAToken);
    assert.strictEqual(invRes.status, 403, "Scenario 7 failed: Unauthorized invoices API must return 403");
    const usersRes = await requestJson(baseUrl, "GET", "/admin/users", empAToken);
    assert.strictEqual(usersRes.status, 403, "Scenario 7 failed: Users API must return 403 for employee");

    // 8 & 9. View-only employee can read jobs, CANNOT create/edit/delete
    const jobsGet = await requestJson(baseUrl, "GET", "/admin/recruitment/jobs", empAToken);
    assert.strictEqual(jobsGet.status, 200, "View-only should allow GET /recruitment/jobs");

    const jobsCreate = await requestJson(baseUrl, "POST", "/admin/recruitment/jobs", empAToken, {
      title: "Unauthorized Job",
      department: "Eng",
      location: "Remote",
      employmentType: "Full-time",
      workArrangement: "Remote",
      experienceRequirement: "2y",
      description: "Test",
    });
    assert.strictEqual(jobsCreate.status, 403, "Scenario 8 failed: View-only must block POST");

    const jobsDelete = await requestJson(baseUrl, "DELETE", `/admin/recruitment/jobs/${new mongoose.Types.ObjectId()}`, empAToken);
    assert.strictEqual(jobsDelete.status, 403, "Scenario 9 failed: View-only must block DELETE");

    // 10 & 11. Employee cannot modify own permissions, others' permissions, or delegate SUPER_ADMIN-only resources
    const selfMod = await requestJson(baseUrl, "PUT", `/admin/employees/${empA._id}/access`, empAToken, {
      pages: [{ resourceKey: "invoices", allowedActions: ["invoices.view"] }],
    });
    assert.strictEqual(selfMod.status, 403, "Scenario 10 failed: Self permission modification must be 403");

    const otherMod = await requestJson(baseUrl, "PUT", `/admin/employees/${empB._id}/access`, empAToken, {
      pages: [{ resourceKey: "recruitment", allowedActions: ["recruitment.view"] }],
    });
    assert.strictEqual(otherMod.status, 403, "Scenario 11 failed: Modifying other employee permissions must be 403");

    const superAdminOnlyAttempt = await requestJson(baseUrl, "PUT", `/admin/employees/${empA._id}/access`, saToken, {
      pages: [{ resourceKey: "users", allowedActions: ["users.view"] }],
    });
    assert.strictEqual(superAdminOnlyAttempt.status, 403, "SuperAdminOnly delegation must be rejected");

    // 20. Multiple employees have independent permissions
    await requestJson(baseUrl, "PUT", `/admin/employees/${empB._id}/access`, saToken, {
      pages: [{ resourceKey: "projects", allowedActions: ["projects.view"], scope: "assigned" }],
    });
    const empBAccess = await requestJson(baseUrl, "GET", "/employee/access/me", empBToken);
    assert.deepStrictEqual(
      empBAccess.data.data.authorizedResources.map((r: any) => r.resourceKey),
      ["projects"],
      "Scenario 20 failed: Employee Beta must see only projects"
    );
    const empBRec = await requestJson(baseUrl, "GET", "/admin/recruitment/jobs", empBToken);
    assert.strictEqual(empBRec.status, 403, "Scenario 20 failed: Employee Beta must not access recruitment");

    // 22. Record-level scope restrictions (projects, tasks, sensitive employee fields)
    const empBProjects = await requestJson(baseUrl, "GET", "/admin/projects", empBToken);
    assert.strictEqual(empBProjects.status, 200);
    const empBProjIds = empBProjects.data.data.map((p: any) => p._id);
    assert(!empBProjIds.includes(projAssigned._id.toString()), "Scenario 22 failed: Emp B must not see unassigned project");
    assert(empBProjIds.includes(projUnassigned._id.toString()), "Scenario 22 failed: Emp B must see assigned project");

    // Grant Emp A projects.view + projects.edit (scoped assigned) and employees.view (no view_sensitive)
    await requestJson(baseUrl, "PUT", `/admin/employees/${empA._id}/access`, saToken, {
      pages: [
        { resourceKey: "recruitment", allowedActions: ["recruitment.view"] },
        { resourceKey: "projects", allowedActions: ["projects.view", "projects.edit"], scope: "assigned" },
        { resourceKey: "tasks", allowedActions: ["tasks.view", "tasks.edit"], scope: "assigned" },
        { resourceKey: "employees", allowedActions: ["employees.view"], scope: "assigned" },
      ],
    });

    const empAEditUnassignedProj = await requestJson(baseUrl, "PATCH", `/admin/projects/${projUnassigned._id}`, empAToken, {
      title: "Hacked Title",
    });
    assert.strictEqual(empAEditUnassignedProj.status, 403, "Scenario 22 failed: Cross-project IDOR edit must be 403");

    const empAEditOtherTask = await requestJson(baseUrl, "PATCH", `/admin/tasks/${taskAssignedToB._id}`, empAToken, {
      title: "Hacked Task",
    });
    assert.strictEqual(empAEditOtherTask.status, 403, "Scenario 22 failed: Cross-employee task IDOR edit must be 403");

    const empASeeEmployees = await requestJson(baseUrl, "GET", "/admin/employees", empAToken);
    assert.strictEqual(empASeeEmployees.status, 200);
    const betaRecord = empASeeEmployees.data.data.find((e: any) => e._id === empB._id.toString());
    assert(betaRecord && betaRecord.salary === undefined, "Scenario 22 failed: Sensitive salary field leaked without employees.view_sensitive");

    // 21. Unauthorized file download blocked
    const dlBlocked = await requestJson(baseUrl, "GET", `/admin/media/${restrictedMedia._id}/download`, empAToken);
    assert.strictEqual(dlBlocked.status, 403, "Scenario 21 failed: Unauthorized file download must be 403");

    // 12, 13, 14. Instant Permission Revocation on active JWT & open tab revision header
    const beforeRev = empAAccessAfterGrant.data.data.revision;
    const revokeRes = await requestJson(baseUrl, "PUT", `/admin/employees/${empA._id}/access`, saToken, {
      pages: [{ resourceKey: "projects", allowedActions: ["projects.view"], scope: "assigned" }],
    });
    assert.strictEqual(revokeRes.status, 200, "Scenario 12 failed");

    // Using the EXACT SAME empAToken (no re-login, simulating active open tab!)
    const revokedJobsRes = await requestJson(baseUrl, "GET", "/admin/recruitment/jobs", empAToken);
    assert.strictEqual(revokedJobsRes.status, 403, "Scenario 13/14 failed: Revoked permission must immediately return 403 on active JWT");
    const newHeaderRev = Number(revokedJobsRes.headers.get("x-permission-revision") || "0");
    assert(newHeaderRev > beforeRev, "Scenario 14 failed: X-Permission-Revision must increment on revocation");

    // 15. Suspended employee blocked immediately, refresh revoked, reactivation restores ONLY explicit permissions
    const suspendRes = await requestJson(baseUrl, "PATCH", `/admin/employees/${empA._id}/status`, saToken, {
      status: "suspended",
    });
    assert.strictEqual(suspendRes.status, 200, "Scenario 15 suspend failed");

    const suspendedAccess = await requestJson(baseUrl, "GET", "/admin/projects", empAToken);
    assert.strictEqual(suspendedAccess.status, 403, "Scenario 15 failed: Suspended employee must be blocked immediately");

    const refreshWhileSuspended = await requestJson(baseUrl, "POST", "/auth/refresh", undefined, {
      refreshToken: empARefresh,
    });
    assert.strictEqual(refreshWhileSuspended.status, 401, "Scenario 15 failed: Suspended employee refresh token must be invalidated");

    const reactivateRes = await requestJson(baseUrl, "PATCH", `/admin/employees/${empA._id}/status`, saToken, {
      status: "active",
    });
    assert.strictEqual(reactivateRes.status, 200);
    const afterReactivateMe = await requestJson(baseUrl, "GET", "/employee/access/me", empAToken);
    assert.deepStrictEqual(
      afterReactivateMe.data.data.authorizedResources.map((r: any) => r.resourceKey),
      ["projects"],
      "Scenario 15 failed: Reactivation must restore ONLY previously assigned permissions"
    );

    // 18 & 19. Employee record intact & permissions persist after registry re-sync (simulated restart)
    await syncPermissionRegistryToDB();
    const afterSyncMe = await requestJson(baseUrl, "GET", "/employee/access/me", empAToken);
    assert.deepStrictEqual(
      afterSyncMe.data.data.authorizedResources.map((r: any) => r.resourceKey),
      ["projects"],
      "Scenario 19 failed: Permissions must persist after server restart / registry sync"
    );
    const empARecordCheck = await Employee.findById(empA._id).lean();
    assert.strictEqual(empARecordCheck?.employeeId, `EMP-A-${ts}`, "Scenario 18 failed: Employee record altered");

    // Audit log & zero duplicates check
    const auditLogs = await PermissionAuditLog.find({ employeeId: empA._id }).lean();
    assert(auditLogs.length >= 4, "Audit log must record permission grants, revokes, and status changes");
    const permRows = await EmployeePermission.find({ employeeId: empA._id }).lean();
    assert.strictEqual(permRows.length, 1, "Zero duplicate EmployeePermission rows allowed");

    // Registry static check
    assert.strictEqual(validatePermissionRegistry(PERMISSION_RESOURCE_REGISTRY).valid, true);

    console.log("\n✅ ALL 22 SECURITY & DYNAMIC RBAC SCENARIOS PASSED!");
  } finally {
    // Cleanup test fixtures so database remains spotless
    await Promise.all([
      User.deleteMany({ _id: { $in: createdIds.users } }),
      Employee.deleteMany({ _id: { $in: createdIds.employees } }),
      Project.deleteMany({ _id: { $in: createdIds.projects } }),
      Task.deleteMany({ _id: { $in: createdIds.tasks } }),
      ClientAccount.deleteMany({ _id: { $in: createdIds.clients } }),
      Media.deleteMany({ _id: { $in: createdIds.media } }),
      EmployeePermission.deleteMany({ employeeId: { $in: createdIds.employees } }),
      PermissionRevision.deleteMany({ employeeId: { $in: createdIds.employees } }),
      PermissionAuditLog.deleteMany({ employeeId: { $in: createdIds.employees } }),
      RefreshToken.deleteMany({ userId: { $in: createdIds.users } }),
    ]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error("❌ RBAC Security Test Suite FAILED:", err);
  process.exit(1);
});
