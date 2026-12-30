"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SoftverraLogoMark } from "@/components/common/softverra-logo-mark";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Milestone,
  Calendar,
  Video,
  MessageSquare,
  Bell,
  FolderOpen,
  Clock,
  UserCheck,
  CalendarDays,
  TrendingUp,
  Megaphone,
  BookOpen,
  ShieldCheck,
  HelpCircle,
  Settings,
  User,
  LogOut,
  Menu,
  X,
  Search,
  UserPlus,
  Users,
  Building2,
  Briefcase,
  Landmark,
  LifeBuoy,
  FileSpreadsheet,
  CreditCard,
  PenTool,
  ScrollText,
  LineChart,
  PieChart,
  PenBox,
  FolderHeart,
  LayoutTemplate,
  Coins,
  Image as ImageIcon,
  Layers,
  Lock,
  Loader2,
  ShieldOff,
  GraduationCap,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { useAuth, type PortalUserRole } from "@/providers/auth-provider";
import { usePermissions } from "@/providers/access-provider";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  UserPlus,
  Users,
  Building2,
  FolderKanban,
  CheckSquare,
  Milestone,
  Briefcase,
  Landmark,
  Clock,
  CalendarDays,
  Video,
  Calendar,
  MessageSquare,
  LifeBuoy,
  FileSpreadsheet,
  CreditCard,
  PenTool,
  ScrollText,
  FolderOpen,
  LineChart,
  PieChart,
  PenBox,
  FolderHeart,
  LayoutTemplate,
  Coins,
  ImageIcon,
  TrendingUp,
  Megaphone,
  BookOpen,
  ShieldCheck,
  HelpCircle,
  Settings,
  Layers,
  GraduationCap,
};

const EMPLOYEE_ALLOWED_ROLES: PortalUserRole[] = [
  "EMPLOYEE",
  "MANAGER",
  "DEVELOPER",
  "DESIGNER",
  "QA_ENGINEER",
  "HR",
  "SALES",
  "MARKETING",
  "FINANCE",
  "ADMIN",
  "SUPER_ADMIN",
];

const NATIVE_EMPLOYEE_ROUTE_MAP: Record<string, string> = {
  "/employee/projects": "projects",
  "/employee/tasks": "tasks",
  "/employee/milestones": "milestones",
  "/employee/calendar": "calendar",
  "/employee/meetings": "meetings",
  "/employee/messages": "messages",
  "/employee/files": "files",
  "/employee/timesheets": "attendance",
  "/employee/attendance": "attendance",
  "/employee/leave": "leave",
  "/employee/support": "support",
  "/employee/performance": "dashboard",
  "/employee/announcements": "dashboard",
  "/employee/kb": "dashboard",
  "/employee/policies": "dashboard",
  "/employee/settings": "dashboard",
};

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const {
    authorizedResources,
    canAccessResource,
    isLoading: accessLoading,
    isSuperAdmin,
    accountBlockedMessage,
    revision,
  } = usePermissions();

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n: string) => n.charAt(0))
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "EP";

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  // Group dynamic authorized resources by category
  const groupedNav = useMemo(() => {
    const groups: Array<{ category: string; items: typeof authorizedResources }> = [];
    const map = new Map<string, typeof authorizedResources>();

    for (const res of authorizedResources) {
      if (res.visibility?.showInEmployeePanel === false) continue;
      if (!map.has(res.category)) map.set(res.category, []);
      map.get(res.category)!.push(res);
    }

    for (const [category, items] of map.entries()) {
      groups.push({ category, items });
    }
    return groups;
  }, [authorizedResources]);

  // Determine required resourceKey for the current URL
  const routeCheck = useMemo(() => {
    const clean = pathname.replace(/\/+$/, "") || "/employee";

    // Profile & Notifications are personal self-service screens for active employees
    if (clean === "/employee/profile" || clean === "/employee/notifications") {
      return { allowed: true, isRoot: false };
    }

    // Dynamic workspace URL: /employee/workspace/<resourceKey>/...
    if (clean.startsWith("/employee/workspace/")) {
      const rest = clean.slice("/employee/workspace/".length);
      const resourceKey = rest.split("/")[0]?.toLowerCase() || "";
      if (!resourceKey) return { allowed: false, isRoot: false, resourceKey: "unknown" };
      return {
        allowed: isSuperAdmin || canAccessResource(resourceKey),
        isRoot: false,
        resourceKey,
      };
    }

    // Native employee routes
    if (NATIVE_EMPLOYEE_ROUTE_MAP[clean]) {
      const requiredKey = NATIVE_EMPLOYEE_ROUTE_MAP[clean];
      return {
        allowed: isSuperAdmin || canAccessResource(requiredKey),
        isRoot: false,
        resourceKey: requiredKey,
      };
    }

    if (clean === "/employee") {
      return {
        allowed: isSuperAdmin || canAccessResource("dashboard"),
        isRoot: true,
        resourceKey: "dashboard",
      };
    }

    // Unregistered / unknown /employee/* routes denied by default
    return { allowed: isSuperAdmin, isRoot: false, resourceKey: "unknown" };
  }, [pathname, isSuperAdmin, canAccessResource]);

  // If employee lands on /employee without dashboard permission, redirect to first granted module
  useEffect(() => {
    if (accessLoading || accountBlockedMessage) return;
    if (routeCheck.isRoot && !routeCheck.allowed && authorizedResources.length > 0) {
      const firstTarget = authorizedResources[0]?.employeeRoute;
      if (firstTarget && firstTarget !== "/employee") {
        router.replace(firstTarget);
      }
    }
  }, [accessLoading, accountBlockedMessage, routeCheck, authorizedResources, router]);

  const firstAuthorizedHref =
    authorizedResources.find((r) => r.employeeRoute !== pathname)?.employeeRoute ||
    authorizedResources[0]?.employeeRoute ||
    "/employee/profile";

  return (
    <AuthGuard allowedRoles={EMPLOYEE_ALLOWED_ROLES} portalName="Employee Portal">
      {accountBlockedMessage ? (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900 border border-rose-500/30 shadow-2xl space-y-5 text-center">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
              <ShieldOff className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-white">Account Access Suspended</h1>
            <p className="text-xs text-slate-400 leading-relaxed">{accountBlockedMessage}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-slate-950 text-white flex flex-col lg:flex-row font-sans">
          {/* Dynamic Sidebar for Desktop */}
          <aside className="hidden lg:flex flex-col w-72 bg-slate-900 border-r border-slate-800 h-full shrink-0 overflow-hidden">
            {/* Brand */}
            <div className="p-6 border-b border-slate-800 flex items-center justify-between shrink-0">
              <Link
                href={authorizedResources[0]?.employeeRoute || "/employee"}
                className="group flex items-center gap-3"
              >
                <SoftverraLogoMark size={38} />
                <div>
                  <div className="font-extrabold text-sm text-white tracking-tight leading-none">
                    Softverra OS
                  </div>
                  <div className="text-[10px] text-blue-400 font-mono tracking-widest uppercase mt-1">
                    Employee Portal · Rev #{revision}
                  </div>
                </div>
              </Link>
            </div>

            {/* Dynamic Nav Links */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-5 custom-scrollbar" data-lenis-prevent>
              {accessLoading ? (
                <div className="py-12 flex flex-col items-center gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                  <span>Loading authorized modules...</span>
                </div>
              ) : groupedNav.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 text-center space-y-2">
                  <Lock className="w-6 h-6 text-slate-500 mx-auto" />
                  <div className="text-xs font-bold text-slate-300">No Modules Assigned</div>
                  <p className="text-[11px] text-slate-500">
                    Your account has no module permissions yet. Contact your Super Admin.
                  </p>
                </div>
              ) : (
                groupedNav.map((group) => (
                  <div key={group.category} className="space-y-1">
                    <div className="px-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                      {group.category}
                    </div>
                    {group.items.map((item) => {
                      const Icon = ICON_MAP[item.visibility?.icon || "Layers"] || Layers;
                      const href = item.employeeRoute || `/employee/workspace/${item.resourceKey}`;
                      const isActive =
                        href === "/employee"
                          ? pathname === "/employee"
                          : pathname === href || pathname.startsWith(`${href}/`);

                      return (
                        <Link
                          key={item.resourceKey}
                          href={href}
                          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                            isActive
                              ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                          <span className="truncate">{item.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* User Card & Logout */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2">
              <Link
                href="/employee/profile"
                className="flex items-center gap-2.5 min-w-0 hover:opacity-85 transition-opacity"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {user?.name || "Employee"}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {authorizedResources.length} module(s) · Profile
                  </div>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 lg:h-full">
            {/* Top Header */}
            <header className="h-16 bg-slate-900/90 border-b border-slate-800 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between backdrop-blur-md shrink-0">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="lg:hidden p-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>

                <div className="relative hidden sm:block w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Authorized workspace search..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-semibold border border-blue-500/20">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                  <span>{authorizedResources.length} Authorized Module(s)</span>
                </div>

                <Link
                  href="/employee/notifications"
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 relative transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-500" />
                </Link>
              </div>
            </header>

            {/* Mobile Dynamic Nav Overlay */}
            <AnimatePresence>
              {mobileMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="lg:hidden bg-slate-900 border-b border-slate-800 p-4 space-y-3 z-40 max-h-[75vh] overflow-y-auto"
                >
                  {groupedNav.length === 0 ? (
                    <div className="text-xs text-slate-400 p-3">No modules assigned.</div>
                  ) : (
                    groupedNav.map((group) => (
                      <div key={group.category} className="space-y-1">
                        <div className="px-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-widest">
                          {group.category}
                        </div>
                        {group.items.map((item) => {
                          const Icon = ICON_MAP[item.visibility?.icon || "Layers"] || Layers;
                          const href =
                            item.employeeRoute || `/employee/workspace/${item.resourceKey}`;
                          return (
                            <Link
                              key={item.resourceKey}
                              href={href}
                              onClick={() => setMobileMenuOpen(false)}
                              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800"
                            >
                              <Icon className="w-4 h-4 text-blue-400" />
                              <span>{item.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Page Content with Direct URL Authorization Gate */}
            <main className="flex-1 min-h-0 p-4 sm:p-8 overflow-y-auto overscroll-contain" data-lenis-prevent>
              {accessLoading ? (
                <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                  <span className="text-xs font-mono uppercase tracking-wider">
                    Verifying Live Permissions...
                  </span>
                </div>
              ) : routeCheck.isRoot && !routeCheck.allowed ? (
                authorizedResources.length > 0 ? (
                  <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
                    <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
                    <span className="text-xs font-semibold">
                      Opening your authorized workspace...
                    </span>
                  </div>
                ) : (
                  <div className="max-w-lg mx-auto py-16 text-center p-8 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
                    <Lock className="w-12 h-12 text-slate-500 mx-auto" />
                    <h1 className="text-2xl font-extrabold text-white">No Pages Assigned Yet</h1>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Your employee account is active, but no Admin or workspace modules have been assigned to you yet. Once your Super Administrator grants page access, your authorized modules will appear here immediately.
                    </p>
                    <Link
                      href="/employee/profile"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
                    >
                      <User className="w-4 h-4" /> View My Profile
                    </Link>
                  </div>
                )
              ) : !routeCheck.allowed ? (
                <UnauthorizedAccess
                  title="Page Access Restricted"
                  message="You are not authorized to access this page. Direct URL access to unassigned or revoked modules is blocked."
                  backHref={firstAuthorizedHref}
                  backLabel={
                    authorizedResources.length > 0
                      ? `Go to ${authorizedResources[0].name}`
                      : "Return to Employee Portal"
                  }
                />
              ) : (
                children
              )}
            </main>
          </div>
        </div>
      )}
    </AuthGuard>
  );
}
