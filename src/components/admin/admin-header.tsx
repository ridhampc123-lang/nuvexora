"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/api-client";
import { useSocket } from "@/providers/socket-provider";
import { Check } from "lucide-react";
import { 
  Search, 
  Bell, 
  LogOut, 
  ExternalLink, 
  ShieldCheck,
  ChevronDown,
  Menu,
  X,
  Sparkles,
  LayoutDashboard, Users, UserPlus, Briefcase, FolderKanban, CheckSquare,
  Milestone, Building2, Landmark, Clock, CalendarDays, Video, Calendar,
  MessageSquare, LifeBuoy, FileSpreadsheet, CreditCard, ScrollText, PenTool,
  FolderOpen, LineChart, PieChart, LayoutTemplate, PenBox, FolderHeart,
  Image as ImageIcon, Key, History, Settings, GraduationCap, Award, FileText
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { motion, AnimatePresence } from "framer-motion";
import { executeMasterExcelExport } from "@/lib/export/master-excel-exporter";

const mobileNavItems = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Leads", href: "/admin/leads", icon: UserPlus },
  { label: "Clients", href: "/admin/clients", icon: Users },
  { label: "Projects", href: "/admin/projects", icon: FolderKanban },
  { label: "Tasks", href: "/admin/tasks", icon: CheckSquare },
  { label: "Recruitment", href: "/admin/careers", icon: UserPlus },
  { label: "Career Assistance", href: "/admin/career-assistance", icon: GraduationCap },
  { label: "Student Portal", href: "/admin/students", icon: GraduationCap },
  { label: "Offer Letters", href: "/admin/offer-letters", icon: FileText },
  { label: "Certificates", href: "/admin/certificates", icon: Award },
  { label: "Employees", href: "/admin/employees", icon: Briefcase },
  { label: "Attendance", href: "/admin/attendance", icon: Clock },
  { label: "Meetings", href: "/admin/meetings", icon: Video },
  { label: "Invoices", href: "/admin/invoices", icon: FileSpreadsheet },
  { label: "Blog CMS", href: "/admin/blog", icon: PenBox },
  { label: "Portfolio CMS", href: "/admin/portfolio", icon: FolderHeart },
  { label: "Services CMS", href: "/admin/services", icon: LayoutTemplate },
  { label: "Analytics", href: "/admin/analytics", icon: PieChart },
  { label: "Reports", href: "/admin/reports", icon: LineChart },
  { label: "Users & Security", href: "/admin/users", icon: ShieldCheck },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function AdminHeader() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: notificationData } = useQuery<{
    notifications: Array<{
      _id: string;
      title: string;
      message: string;
      type: "info" | "success" | "warning" | "alert";
      isRead: boolean;
      link?: string;
      createdAt: string;
    }>;
    unreadCount: number;
  }>({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const res = await apiClient.get("/admin/notifications");
      return res.data?.data ?? { notifications: [], unreadCount: 0 };
    },
    staleTime: 10000,
    refetchOnWindowFocus: true,
  });

  const notifications = notificationData?.notifications ?? [];
  const unreadCount = notificationData?.unreadCount ?? 0;

  useEffect(() => {
    if (!socket) return;
    const onNewNotification = () => {
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    };
    socket.on("notification", onNewNotification);
    socket.on("new_notification", onNewNotification);
    return () => {
      socket.off("notification", onNewNotification);
      socket.off("new_notification", onNewNotification);
    };
  }, [socket, queryClient]);

  const handleMarkRead = async (id: string) => {
    try {
      await apiClient.patch(`/admin/notifications/${id}/read`);
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch("/admin/notifications/read-all");
      queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    } catch {
      // ignore
    }
  };

  // Generate simple breadcrumb text
  const pathParts = pathname.split("/").filter(Boolean);
  const currentPage = pathParts.length > 1 ? pathParts[1].toUpperCase() : "DASHBOARD";

  return (
    <>
      <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between z-20 select-none">
        {/* Left Search & Breadcrumb */}
        <div className="flex items-center gap-3 sm:gap-6">
          {/* Mobile Hamburger Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition-colors"
            aria-label="Toggle Mobile Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 font-mono">
            ADMIN / <span className="text-blue-600 dark:text-blue-400 font-extrabold">{currentPage}</span>
          </div>

          <div className="relative hidden md:block w-72">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search CMS, leads, articles..."
              className="w-full pl-9 pr-4 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 transition-all outline-none"
            />
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Master Export Excel Button */}
          <button
            type="button"
            onClick={executeMasterExcelExport}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold transition-all"
            title="Download Master Excel Spreadsheet with all system data (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Master Export</span>
          </button>

          {/* Backup Shortcut Link */}
          <Link
            href="/admin/backup"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 text-xs font-bold transition-all"
            title="Emergency Backups & Disaster Recovery"
          >
            <span>Backups</span>
          </Link>

          {/* View Live Site Button */}
          <Link
            href="/"
            target="_blank"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
          >
            <span>Live Site</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          </Link>

          {/* Notifications Dropdown Trigger */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors relative"
              aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-4 z-50 space-y-3 text-slate-900 dark:text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full">
                        {unreadCount} New
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[10px] font-bold text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Mark all read</span>
                    </button>
                  )}
                </div>
                <div className="space-y-2 text-xs max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-slate-500 dark:text-slate-400">
                      <Bell className="w-5 h-5 mx-auto mb-1.5 opacity-40" />
                      <p className="font-medium">No notifications yet</p>
                      <p className="text-[11px] opacity-75 mt-0.5">Real-time alerts will appear here.</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n._id}
                        onClick={() => {
                          if (!n.isRead) handleMarkRead(n._id);
                          setShowNotifications(false);
                        }}
                        className={`p-2.5 rounded-xl cursor-pointer transition-colors ${
                          n.isRead
                            ? "bg-slate-50/70 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                            : "bg-blue-50/70 dark:bg-blue-950/40 text-slate-800 dark:text-slate-100 font-medium hover:bg-blue-100/60 dark:hover:bg-blue-950/60"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`font-bold block ${n.isRead ? "text-slate-800 dark:text-slate-200" : "text-blue-700 dark:text-blue-400"}`}>
                            {n.title}
                          </span>
                          {!n.isRead && (
                            <span className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] mt-0.5 leading-snug">{n.message}</p>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          {new Date(n.createdAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <ThemeToggle />

          {/* User Profile Menu */}
          <div className="relative border-l border-slate-200 dark:border-slate-800 pl-3">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
                SA
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 hidden sm:inline">Admin</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50 text-xs text-slate-900 dark:text-slate-100">
                <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-900 dark:text-slate-100">Super Admin</div>
                  <div className="text-[10px] text-slate-400">contact@softverra.tech</div>
                </div>
                <Link href="/admin/settings" className="flex items-center gap-2 p-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl text-slate-700 dark:text-slate-200 font-medium">
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  Security Settings
                </Link>
                <Link href="/" className="flex items-center gap-2 p-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl font-medium">
                  <LogOut className="w-4 h-4 text-rose-500" />
                  Log Out
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Overlay Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            data-lenis-prevent
            className="lg:hidden bg-slate-950 text-slate-300 border-b border-slate-800 p-4 z-40 max-h-[75vh] overflow-y-auto"
          >
            <div className="text-[10px] font-extrabold text-blue-400 uppercase tracking-widest px-3 mb-2 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Admin Mobile Menu</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {mobileNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-blue-600 text-white shadow-md"
                        : "text-slate-400 hover:bg-slate-900 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
