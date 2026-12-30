"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { useAuth } from "@/providers/auth-provider";
import { SoftverraLogoMark } from "@/components/common/softverra-logo-mark";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { studentApi } from "@/lib/api/student-api";
import { apiClient } from "@/lib/api/api-client";
import {
  LayoutDashboard,
  CheckSquare,
  Clock,
  Video,
  BookOpen,
  TrendingUp,
  Calendar,
  Megaphone,
  LifeBuoy,
  Award,
  User,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
} from "lucide-react";

const studentNav = [
  { label: "Dashboard", href: "/student", icon: LayoutDashboard },
  { label: "Tasks & Assignments", href: "/student/tasks", icon: CheckSquare },
  { label: "Attendance", href: "/student/attendance", icon: Clock },
  { label: "Online Meetings", href: "/student/meetings", icon: Video },
  { label: "Learning Material", href: "/student/resources", icon: BookOpen },
  { label: "Progress & Grades", href: "/student/progress", icon: TrendingUp },
  { label: "Calendar", href: "/student/calendar", icon: Calendar },
  { label: "Announcements", href: "/student/announcements", icon: Megaphone },
  { label: "Fees & Payments", href: "/student/fees", icon: CreditCard },
  { label: "Support", href: "/student/support", icon: LifeBuoy },
  { label: "Certificates", href: "/student/certificates", icon: Award },
  { label: "My Profile", href: "/student/profile", icon: User },
];

export default function StudentPortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    studentApi
      .getNotifications()
      .then((list: any[]) => {
        if (Array.isArray(list)) {
          setUnreadCount(list.filter((n) => !n.isRead).length);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {}
    logout();
    router.push("/login");
  };

  const currentItem = studentNav.find((n) =>
    n.href === "/student" ? pathname === "/student" : pathname.startsWith(n.href)
  );

  return (
    <AuthGuard allowedRoles={["STUDENT"]} portalName="Student Learning Portal">
      <div className="flex h-screen w-full bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans text-slate-900 dark:text-slate-100 antialiased">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:flex flex-col justify-between bg-slate-950 text-slate-300 border-r border-slate-800 transition-all duration-300 select-none ${
            collapsed ? "w-20" : "w-64"
          }`}
        >
          <div className="flex flex-col min-h-0 flex-1">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
              <Link href="/student" className="flex items-center gap-2.5 overflow-hidden">
                <SoftverraLogoMark className="w-8 h-8 shrink-0" />
                {!collapsed && (
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-extrabold text-white tracking-tight">
                      Softverra
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-blue-400">
                      Student Portal
                    </span>
                  </div>
                )}
              </Link>
              <button
                onClick={() => setCollapsed(!collapsed)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Toggle Sidebar"
              >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {studentNav.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/student"
                    ? pathname === "/student"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-900"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-3 border-t border-slate-800/80">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-slate-950 text-slate-200 flex flex-col h-full z-10 border-r border-slate-800">
              <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <SoftverraLogoMark className="w-8 h-8" />
                  <span className="font-extrabold text-sm text-white">Student Portal</span>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {studentNav.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/student"
                      ? pathname === "/student"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        active
                          ? "bg-blue-600 text-white"
                          : "text-slate-400 hover:text-white hover:bg-slate-900"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-slate-800">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Open Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono">
                STUDENT /{" "}
                <span className="text-blue-600 dark:text-blue-400 font-extrabold">
                  {currentItem?.label || "PORTAL"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Link
                href="/student/announcements"
                className="relative p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Notifications & Announcements"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/student/profile"
                className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  {user?.name?.charAt(0)?.toUpperCase() || "S"}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {user?.name || "Student"}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                    {user?.email}
                  </div>
                </div>
              </Link>
            </div>
          </header>

          <main
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8"
            data-lenis-prevent
          >
            {children}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
