import fs from "fs";
import path from "path";
import {
  PERMISSION_RESOURCE_REGISTRY,
  findResourceByAdminPath,
  validatePermissionRegistry,
} from "../registry/permission-registry.js";
import adminRoutes from "../routes/admin.routes.js";
import recruitmentAdminRoutes from "../routes/recruitment-admin.routes.js";
import careerAssistanceAdminRoutes from "../routes/career-assistance-admin.routes.js";
import employeeRoutes from "../routes/employee.routes.js";
import projectRoutes from "../routes/project.routes.js";
import leadRoutes from "../routes/lead.routes.js";
import blogRoutes from "../routes/blog.routes.js";
import serviceRoutes from "../routes/service.routes.js";
import businessRoutes from "../routes/business.routes.js";

function walkNextAdminPages(dir: string, rootDir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkNextAdminPages(full, rootDir));
    } else if (entry.isFile() && entry.name === "page.tsx") {
      const rel = path.relative(rootDir, dir).replace(/\\/g, "/");
      const route = rel ? `/admin/${rel}` : "/admin";
      results.push(route);
    }
  }
  return results;
}

interface RouteAuditEntry {
  method: string;
  path: string;
  hasAuthOrPerm: boolean;
}

function inspectExpressRouter(
  router: any,
  prefix: string,
  inheritedAuth: boolean = false
): RouteAuditEntry[] {
  const entries: RouteAuditEntry[] = [];
  const stack = router?.stack || [];
  let routerLevelAuth = inheritedAuth;

  for (const layer of stack) {
    if (!layer.route && layer.name === "router" && layer.handle) {
      // Nested router (e.g. /recruitment, /career-assistance)
      const regexSrc = layer.regexp?.source || "";
      const suffix = regexSrc.includes("recruitment")
        ? "/recruitment"
        : regexSrc.includes("career-assistance")
        ? "/career-assistance"
        : "";
      const nestedPrefix = `${prefix}${suffix}`;
      entries.push(...inspectExpressRouter(layer.handle, nestedPrefix, routerLevelAuth));
      continue;
    }

    if (!layer.route) {
      // Middleware at router level
      const fnName = String(layer.name || layer.handle?.name || "");
      const fnSrc = String(layer.handle || "");
      if (
        fnName.includes("verifyJWT") ||
        fnName.includes("authenticateJWT") ||
        fnSrc.includes("requirePermission") ||
        fnSrc.includes("requireSuperAdmin")
      ) {
        routerLevelAuth = true;
      }
      continue;
    }

    const routePath = `${prefix}${layer.route.path}`;
    const routeStack = layer.route.stack || [];
    const hasExplicitGuard = routeStack.some((s: any) => {
      const fnStr = String(s.handle || "");
      const name = String(s.name || s.handle?.name || "");
      return (
        fnStr.includes("userPermissions") ||
        fnStr.includes("SUPER_ADMIN") ||
        fnStr.includes("allowedRoles") ||
        name.includes("require") ||
        name.includes("authorize")
      );
    });

    const hasRouteLevelAuth = routeStack.some((s: any) => {
      const fnStr = String(s.handle || "");
      const name = String(s.name || s.handle?.name || "");
      return (
        name.includes("verifyJWT") ||
        name.includes("authenticateJWT") ||
        fnStr.includes("Authentication required")
      );
    });

    const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
    for (const method of methods) {
      entries.push({
        method,
        path: routePath,
        hasAuthOrPerm: (routerLevelAuth || hasRouteLevelAuth) && hasExplicitGuard,
      });
    }
  }
  return entries;
}

function run() {
  let failed = false;

  console.log("🔍 1. Validating Centralized Permission Resource Registry...");
  const regValidation = validatePermissionRegistry(PERMISSION_RESOURCE_REGISTRY);
  if (!regValidation.valid) {
    console.error("❌ Registry integrity errors:");
    for (const err of regValidation.errors) console.error("  -", err);
    failed = true;
  } else {
    console.log(`✅ Registry valid (${PERMISSION_RESOURCE_REGISTRY.length} resources).`);
  }

  console.log("\n🔍 2. Checking all Next.js Admin Panel routes (src/app/admin/**/page.tsx)...");
  const workspaceRoot = process.cwd().endsWith("server")
    ? path.resolve(process.cwd(), "..")
    : process.cwd();
  const adminAppDir = path.join(workspaceRoot, "src", "app", "admin");
  const adminRoutesOnDisk = walkNextAdminPages(adminAppDir, adminAppDir);

  const unregisteredAdminRoutes: string[] = [];
  for (const route of adminRoutesOnDisk) {
    // Convert Next.js [param] to dummy concrete segment for pattern matcher
    const samplePath = route.replace(/\[([^\]]+)\]/g, "sample_$1");
    const matched = findResourceByAdminPath(samplePath);
    if (!matched) {
      unregisteredAdminRoutes.push(route);
    }
  }

  if (unregisteredAdminRoutes.length > 0) {
    console.error("❌ Unregistered Admin Panel pages detected (missing permission configuration):");
    for (const r of unregisteredAdminRoutes) console.error("  -", r);
    failed = true;
  } else {
    console.log(`✅ All ${adminRoutesOnDisk.length} Admin Panel pages are registered in the centralized permission registry.`);
  }

  console.log("\n🔍 3. Auditing Express protected API endpoints for explicit authorization middleware...");
  const adminAudit = [
    ...inspectExpressRouter(adminRoutes, "/api/v1/admin"),
    ...inspectExpressRouter(recruitmentAdminRoutes, "/api/v1/admin/recruitment", true),
    ...inspectExpressRouter(careerAssistanceAdminRoutes, "/api/v1/admin/career-assistance", true),
  ];

  // Check unprotected endpoints in admin routers
  const unprotectedAdmin = adminAudit.filter((r) => !r.hasAuthOrPerm);
  if (unprotectedAdmin.length > 0) {
    console.error("❌ Admin API endpoints missing explicit permission/role authorization:");
    for (const u of unprotectedAdmin) console.error(`  - ${u.method} ${u.path}`);
    failed = true;
  } else {
    console.log(`✅ All ${adminAudit.length} Admin & Recruitment API routes enforce explicit authorization middleware.`);
  }

  // Also check employee, project, lead, blog, service, business protected routes
  const otherRouters = [
    { name: "employee", router: employeeRoutes, prefix: "/api/v1/employee", allowOpen: ["/api/v1/employee/access/me", "/api/v1/employee/my/notifications", "/api/v1/employee/my/notifications/:id/read"] },
    { name: "project", router: projectRoutes, prefix: "/api/v1/projects", allowOpen: ["/api/v1/projects/"] },
    { name: "lead", router: leadRoutes, prefix: "/api/v1/leads", allowOpen: ["/api/v1/leads/"] },
    { name: "blog", router: blogRoutes, prefix: "/api/v1/blogs", allowOpen: ["/api/v1/blogs/", "/api/v1/blogs/:slug"] },
    { name: "service", router: serviceRoutes, prefix: "/api/v1/services", allowOpen: ["/api/v1/services/", "/api/v1/services/slug/:slug", "/api/v1/services/:id"] },
    { name: "business", router: businessRoutes, prefix: "/api/v1/business", allowOpen: [] },
  ];

  for (const item of otherRouters) {
    const routes = inspectExpressRouter(item.router, item.prefix);
    const missing = routes.filter(
      (r) => !r.hasAuthOrPerm && !item.allowOpen.includes(r.path) && r.method !== "GET"
    );
    if (missing.length > 0) {
      console.error(`❌ ${item.name} endpoints missing authorization:`, missing);
      failed = true;
    }
  }
  console.log("✅ Secondary routers (employee, project, lead, blog, service, business) audited.");

  if (failed) {
    console.error("\n❌ RBAC Integrity Verification FAILED.");
    process.exit(1);
  }
  console.log("\n✅ RBAC Integrity Verification PASSED with zero gaps.");
}

run();
