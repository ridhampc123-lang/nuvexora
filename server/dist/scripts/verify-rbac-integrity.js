"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const permission_registry_js_1 = require("../registry/permission-registry.js");
const admin_routes_js_1 = __importDefault(require("../routes/admin.routes.js"));
const recruitment_admin_routes_js_1 = __importDefault(require("../routes/recruitment-admin.routes.js"));
const career_assistance_admin_routes_js_1 = __importDefault(require("../routes/career-assistance-admin.routes.js"));
const employee_routes_js_1 = __importDefault(require("../routes/employee.routes.js"));
const project_routes_js_1 = __importDefault(require("../routes/project.routes.js"));
const lead_routes_js_1 = __importDefault(require("../routes/lead.routes.js"));
const blog_routes_js_1 = __importDefault(require("../routes/blog.routes.js"));
const service_routes_js_1 = __importDefault(require("../routes/service.routes.js"));
const business_routes_js_1 = __importDefault(require("../routes/business.routes.js"));
function walkNextAdminPages(dir, rootDir) {
    const results = [];
    if (!fs_1.default.existsSync(dir))
        return results;
    for (const entry of fs_1.default.readdirSync(dir, { withFileTypes: true })) {
        const full = path_1.default.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...walkNextAdminPages(full, rootDir));
        }
        else if (entry.isFile() && entry.name === "page.tsx") {
            const rel = path_1.default.relative(rootDir, dir).replace(/\\/g, "/");
            const route = rel ? `/admin/${rel}` : "/admin";
            results.push(route);
        }
    }
    return results;
}
function inspectExpressRouter(router, prefix, inheritedAuth = false) {
    const entries = [];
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
            if (fnName.includes("verifyJWT") ||
                fnName.includes("authenticateJWT") ||
                fnSrc.includes("requirePermission") ||
                fnSrc.includes("requireSuperAdmin")) {
                routerLevelAuth = true;
            }
            continue;
        }
        const routePath = `${prefix}${layer.route.path}`;
        const routeStack = layer.route.stack || [];
        const hasExplicitGuard = routeStack.some((s) => {
            const fnStr = String(s.handle || "");
            const name = String(s.name || s.handle?.name || "");
            return (fnStr.includes("userPermissions") ||
                fnStr.includes("SUPER_ADMIN") ||
                fnStr.includes("allowedRoles") ||
                name.includes("require") ||
                name.includes("authorize"));
        });
        const hasRouteLevelAuth = routeStack.some((s) => {
            const fnStr = String(s.handle || "");
            const name = String(s.name || s.handle?.name || "");
            return (name.includes("verifyJWT") ||
                name.includes("authenticateJWT") ||
                fnStr.includes("Authentication required"));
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
    const regValidation = (0, permission_registry_js_1.validatePermissionRegistry)(permission_registry_js_1.PERMISSION_RESOURCE_REGISTRY);
    if (!regValidation.valid) {
        console.error("❌ Registry integrity errors:");
        for (const err of regValidation.errors)
            console.error("  -", err);
        failed = true;
    }
    else {
        console.log(`✅ Registry valid (${permission_registry_js_1.PERMISSION_RESOURCE_REGISTRY.length} resources).`);
    }
    console.log("\n🔍 2. Checking all Next.js Admin Panel routes (src/app/admin/**/page.tsx)...");
    const workspaceRoot = process.cwd().endsWith("server")
        ? path_1.default.resolve(process.cwd(), "..")
        : process.cwd();
    const adminAppDir = path_1.default.join(workspaceRoot, "src", "app", "admin");
    const adminRoutesOnDisk = walkNextAdminPages(adminAppDir, adminAppDir);
    const unregisteredAdminRoutes = [];
    for (const route of adminRoutesOnDisk) {
        // Convert Next.js [param] to dummy concrete segment for pattern matcher
        const samplePath = route.replace(/\[([^\]]+)\]/g, "sample_$1");
        const matched = (0, permission_registry_js_1.findResourceByAdminPath)(samplePath);
        if (!matched) {
            unregisteredAdminRoutes.push(route);
        }
    }
    if (unregisteredAdminRoutes.length > 0) {
        console.error("❌ Unregistered Admin Panel pages detected (missing permission configuration):");
        for (const r of unregisteredAdminRoutes)
            console.error("  -", r);
        failed = true;
    }
    else {
        console.log(`✅ All ${adminRoutesOnDisk.length} Admin Panel pages are registered in the centralized permission registry.`);
    }
    console.log("\n🔍 3. Auditing Express protected API endpoints for explicit authorization middleware...");
    const adminAudit = [
        ...inspectExpressRouter(admin_routes_js_1.default, "/api/v1/admin"),
        ...inspectExpressRouter(recruitment_admin_routes_js_1.default, "/api/v1/admin/recruitment", true),
        ...inspectExpressRouter(career_assistance_admin_routes_js_1.default, "/api/v1/admin/career-assistance", true),
    ];
    // Check unprotected endpoints in admin routers
    const unprotectedAdmin = adminAudit.filter((r) => !r.hasAuthOrPerm);
    if (unprotectedAdmin.length > 0) {
        console.error("❌ Admin API endpoints missing explicit permission/role authorization:");
        for (const u of unprotectedAdmin)
            console.error(`  - ${u.method} ${u.path}`);
        failed = true;
    }
    else {
        console.log(`✅ All ${adminAudit.length} Admin & Recruitment API routes enforce explicit authorization middleware.`);
    }
    // Also check employee, project, lead, blog, service, business protected routes
    const otherRouters = [
        { name: "employee", router: employee_routes_js_1.default, prefix: "/api/v1/employee", allowOpen: ["/api/v1/employee/access/me", "/api/v1/employee/my/notifications", "/api/v1/employee/my/notifications/:id/read"] },
        { name: "project", router: project_routes_js_1.default, prefix: "/api/v1/projects", allowOpen: ["/api/v1/projects/"] },
        { name: "lead", router: lead_routes_js_1.default, prefix: "/api/v1/leads", allowOpen: ["/api/v1/leads/"] },
        { name: "blog", router: blog_routes_js_1.default, prefix: "/api/v1/blogs", allowOpen: ["/api/v1/blogs/", "/api/v1/blogs/:slug"] },
        { name: "service", router: service_routes_js_1.default, prefix: "/api/v1/services", allowOpen: ["/api/v1/services/", "/api/v1/services/slug/:slug", "/api/v1/services/:id"] },
        { name: "business", router: business_routes_js_1.default, prefix: "/api/v1/business", allowOpen: [] },
    ];
    for (const item of otherRouters) {
        const routes = inspectExpressRouter(item.router, item.prefix);
        const missing = routes.filter((r) => !r.hasAuthOrPerm && !item.allowOpen.includes(r.path) && r.method !== "GET");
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
