"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERMISSION_RESOURCE_REGISTRY = void 0;
exports.validatePermissionRegistry = validatePermissionRegistry;
exports.getResourceByKey = getResourceByKey;
exports.getAllValidPermissionKeys = getAllValidPermissionKeys;
exports.getDelegablePermissionKeys = getDelegablePermissionKeys;
exports.matchRoutePattern = matchRoutePattern;
exports.findResourceByAdminPath = findResourceByAdminPath;
exports.syncPermissionRegistryToDB = syncPermissionRegistryToDB;
const permission_resource_model_js_1 = require("../models/permission-resource.model.js");
/**
 * Centralized Dynamic Permission Resource Registry.
 * Single source of truth for all Admin Panel modules, Employee Panel workspaces,
 * granular action keys, route guards, and MongoDB PermissionResource synchronization.
 *
 * Future modules: add a new definition here, protect its Express routes with
 * `requirePermission("<resourceKey>.<action>")`, and run startup sync.
 * New modules appear automatically in Manage Page Access with access denied by default.
 */
exports.PERMISSION_RESOURCE_REGISTRY = [
    // ==================== OVERVIEW ====================
    {
        resourceKey: "dashboard",
        name: "Dashboard",
        description: "Executive overview metrics, KPI summary cards, and assigned workspace telemetry.",
        category: "Overview",
        parentResource: null,
        route: "/admin",
        routePatterns: ["/admin"],
        employeeRoute: "/employee",
        requiredViewPermission: "dashboard.view",
        availableActions: [
            { key: "view", label: "View Dashboard", description: "Access overview metrics and KPI summary", permissionKey: "dashboard.view" },
            { key: "view_analytics", label: "View Revenue & Executive Metrics", description: "Inspect aggregated business performance metrics", permissionKey: "dashboard.view_analytics", isSensitive: true },
            { key: "export_summary", label: "Export Summary", description: "Download dashboard snapshot summaries", permissionKey: "dashboard.export_summary" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "LayoutDashboard", order: 1 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== CRM ====================
    {
        resourceKey: "leads",
        name: "Lead Management",
        description: "Inbound consultation inquiries, lead qualification pipeline, and meeting link dispatch.",
        category: "CRM",
        parentResource: null,
        route: "/admin/leads",
        routePatterns: ["/admin/leads"],
        employeeRoute: "/employee/workspace/leads",
        requiredViewPermission: "leads.view",
        availableActions: [
            { key: "view", label: "View Leads", description: "Read inbound lead inquiries and status", permissionKey: "leads.view" },
            { key: "edit", label: "Edit Lead Status", description: "Update qualification stage and internal notes", permissionKey: "leads.edit" },
            { key: "send_meeting", label: "Send Meeting Link", description: "Dispatch consultation meeting invites to leads", permissionKey: "leads.send_meeting" },
            { key: "delete", label: "Delete Leads", description: "Permanently remove lead records", permissionKey: "leads.delete", isSensitive: true },
            { key: "export", label: "Export Leads", description: "Export lead pipeline records", permissionKey: "leads.export" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "UserPlus", order: 10 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "clients",
        name: "Client Management",
        description: "Enterprise client accounts, tier metadata, account managers, and client portal profiles.",
        category: "CRM",
        parentResource: null,
        route: "/admin/clients",
        routePatterns: ["/admin/clients", "/admin/clients/:id"],
        employeeRoute: "/employee/workspace/clients",
        requiredViewPermission: "clients.view",
        availableActions: [
            { key: "view", label: "View Clients", description: "View client directory and account profiles", permissionKey: "clients.view" },
            { key: "create", label: "Create Clients", description: "Onboard new enterprise client accounts", permissionKey: "clients.create" },
            { key: "edit", label: "Edit Clients", description: "Modify client account details and status", permissionKey: "clients.edit" },
            { key: "delete", label: "Delete Clients", description: "Remove client accounts and linked access", permissionKey: "clients.delete", isSensitive: true },
            { key: "export", label: "Export Clients", description: "Export client CRM data", permissionKey: "clients.export" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Users", order: 11 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "companies",
        name: "Companies Directory",
        description: "Partner and client company organizations, billing metadata, and industry records.",
        category: "CRM",
        parentResource: "clients",
        route: "/admin/companies",
        routePatterns: ["/admin/companies"],
        employeeRoute: "/employee/workspace/companies",
        requiredViewPermission: "companies.view",
        availableActions: [
            { key: "view", label: "View Companies", description: "Browse registered client organizations", permissionKey: "companies.view" },
            { key: "create", label: "Create Companies", description: "Register new company records", permissionKey: "companies.create" },
            { key: "edit", label: "Edit Companies", description: "Update company details and contracts", permissionKey: "companies.edit" },
            { key: "delete", label: "Delete Companies", description: "Delete company records", permissionKey: "companies.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Building2", order: 12 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== PROJECTS ====================
    {
        resourceKey: "projects",
        name: "Project Management",
        description: "Client delivery projects, status progression, assignments, and project deliverables.",
        category: "Projects",
        parentResource: null,
        route: "/admin/projects",
        routePatterns: ["/admin/projects"],
        employeeRoute: "/employee/workspace/projects",
        requiredViewPermission: "projects.view",
        availableActions: [
            { key: "view", label: "View Projects", description: "View assigned projects (or all if global scope granted)", permissionKey: "projects.view" },
            { key: "create", label: "Create Projects", description: "Create new delivery projects", permissionKey: "projects.create" },
            { key: "edit", label: "Edit Projects", description: "Modify project metadata and details", permissionKey: "projects.edit" },
            { key: "delete", label: "Delete Projects", description: "Delete project records", permissionKey: "projects.delete", isSensitive: true },
            { key: "assign", label: "Assign Employees", description: "Assign or unassign team members on projects", permissionKey: "projects.assign" },
            { key: "update_status", label: "Update Project Status", description: "Advance project phase and completion percentage", permissionKey: "projects.update_status" },
            { key: "view_files", label: "View Project Files", description: "Inspect project-linked files and deliverables", permissionKey: "projects.view_files" },
            { key: "view_all_records", label: "View All Organization Projects", description: "Override assigned-only scope to view all company projects", permissionKey: "projects.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "FolderKanban", order: 20 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "tasks",
        name: "Task Management",
        description: "Engineering and operational tasks, priorities, due dates, and completion tracking.",
        category: "Projects",
        parentResource: "projects",
        route: "/admin/tasks",
        routePatterns: ["/admin/tasks"],
        employeeRoute: "/employee/workspace/tasks",
        requiredViewPermission: "tasks.view",
        availableActions: [
            { key: "view", label: "View Tasks", description: "View assigned tasks (or all with global scope)", permissionKey: "tasks.view" },
            { key: "create", label: "Create Tasks", description: "Create new project tasks", permissionKey: "tasks.create" },
            { key: "edit", label: "Edit Tasks", description: "Update task descriptions, priorities, and details", permissionKey: "tasks.edit" },
            { key: "delete", label: "Delete Tasks", description: "Delete tasks", permissionKey: "tasks.delete", isSensitive: true },
            { key: "assign", label: "Assign Tasks", description: "Assign tasks to team members", permissionKey: "tasks.assign" },
            { key: "update_status", label: "Update Task Status", description: "Move tasks across workflow stages", permissionKey: "tasks.update_status" },
            { key: "view_all_records", label: "View All Tasks", description: "View tasks across all employees and projects", permissionKey: "tasks.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "CheckSquare", order: 21 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "milestones",
        name: "Milestone Management",
        description: "Project delivery milestones, target dates, and stage-gate tracking.",
        category: "Projects",
        parentResource: "projects",
        route: "/admin/milestones",
        routePatterns: ["/admin/milestones"],
        employeeRoute: "/employee/workspace/milestones",
        requiredViewPermission: "milestones.view",
        availableActions: [
            { key: "view", label: "View Milestones", description: "View project milestones", permissionKey: "milestones.view" },
            { key: "create", label: "Create Milestones", description: "Add milestones to projects", permissionKey: "milestones.create" },
            { key: "edit", label: "Edit Milestones", description: "Update milestone dates and statuses", permissionKey: "milestones.edit" },
            { key: "delete", label: "Delete Milestones", description: "Remove milestones from projects", permissionKey: "milestones.delete", isSensitive: true },
            { key: "view_all_records", label: "View All Milestones", description: "View milestones across all projects", permissionKey: "milestones.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Milestone", order: 22 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== HR & RECRUITMENT ====================
    {
        resourceKey: "recruitment",
        name: "Recruitment Management",
        description: "Job openings, dynamic application form builders, candidate applications, and resume downloads.",
        category: "HR & Recruitment",
        parentResource: null,
        route: "/admin/careers",
        routePatterns: [
            "/admin/careers",
            "/admin/careers/:jobId/applications",
            "/admin/careers/:jobId/applications/:applicationId",
            "/admin/careers/:jobId/form-builder",
        ],
        employeeRoute: "/employee/workspace/recruitment",
        requiredViewPermission: "recruitment.view",
        availableActions: [
            { key: "view", label: "View Jobs & Pipeline", description: "View job positions and recruitment summary", permissionKey: "recruitment.view" },
            { key: "create", label: "Create Job Positions", description: "Create new open job postings", permissionKey: "recruitment.create" },
            { key: "edit", label: "Edit Job Positions", description: "Modify job descriptions, requirements, and details", permissionKey: "recruitment.edit" },
            { key: "delete", label: "Delete Jobs & Applications", description: "Permanently delete job positions or candidate records", permissionKey: "recruitment.delete", isSensitive: true },
            { key: "export", label: "Export Candidates", description: "Export recruitment and candidate datasets", permissionKey: "recruitment.export" },
            { key: "manage_applications", label: "Manage Applications", description: "Open candidate profiles and review submissions", permissionKey: "recruitment.manage_applications" },
            { key: "change_candidate_status", label: "Change Candidate Status", description: "Shortlist, reject, hire, and annotate candidates", permissionKey: "recruitment.change_candidate_status" },
            { key: "download_resumes", label: "Download Resumes", description: "Preview and download candidate resumes and attachments", permissionKey: "recruitment.download_resumes", isSensitive: true },
            { key: "manage_forms", label: "Configure Application Forms", description: "Edit and publish custom job application forms", permissionKey: "recruitment.manage_forms" },
            { key: "manage_links", label: "Manage Application Links", description: "Activate, pause, or configure public job links", permissionKey: "recruitment.manage_links" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "UserPlus", order: 30 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "career_assistance",
        name: "Career Assistance",
        description: "₹299 Career Assistance Program registrations, Razorpay payment verification, candidate guidance, and mentor assignments.",
        category: "HR & Recruitment",
        parentResource: null,
        route: "/admin/career-assistance",
        routePatterns: [
            "/admin/career-assistance",
            "/admin/career-assistance/:registrationId",
        ],
        employeeRoute: "/employee/workspace/career_assistance",
        requiredViewPermission: "career_assistance.view",
        availableActions: [
            { key: "view", label: "View Dashboard & Overview", description: "View Career Assistance dashboard and assigned pipeline", permissionKey: "career_assistance.view" },
            { key: "view_candidates", label: "View Candidate Profiles & Resumes", description: "Open complete candidate profiles and download resumes", permissionKey: "career_assistance.view_candidates", isSensitive: true },
            { key: "create", label: "Create Records", description: "Create manual guidance or registration entries", permissionKey: "career_assistance.create" },
            { key: "edit", label: "Edit Registrations & Status", description: "Update workflow status and internal notes", permissionKey: "career_assistance.edit" },
            { key: "assign", label: "Assign Mentors / Employees", description: "Assign candidates to team members for guidance", permissionKey: "career_assistance.assign" },
            { key: "contact", label: "Contact Candidates", description: "Send emails, WhatsApp outreach, and log contact attempts", permissionKey: "career_assistance.contact" },
            { key: "assessment", label: "Create Candidate Assessment", description: "Record candidate assessments and identified weaknesses", permissionKey: "career_assistance.assessment" },
            { key: "guidance.manage", label: "Manage Guidance & Sessions", description: "Update recommendations, share resources, and record sessions", permissionKey: "career_assistance.guidance.manage" },
            { key: "payment.view", label: "View Payment Records", description: "Inspect Razorpay payment records and reconciliation details", permissionKey: "career_assistance.payment.view", isSensitive: true },
            { key: "export", label: "Export Reports", description: "Export Career Assistance reports and candidate data", permissionKey: "career_assistance.export" },
            { key: "delete", label: "Delete / Anonymize Records", description: "Delete unpaid drafts or anonymize candidate records", permissionKey: "career_assistance.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "GraduationCap", order: 30.5 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "students",
        name: "Student Portal & LMS",
        description: "Complete Student Management, courses, batches, tasks, attendance, meetings, learning resources, support tickets, and progress evaluation.",
        category: "HR & Recruitment",
        parentResource: null,
        route: "/admin/students",
        routePatterns: [
            "/admin/students",
            "/admin/students/:id",
        ],
        employeeRoute: "/mentor",
        requiredViewPermission: "students.view",
        availableActions: [
            { key: "view", label: "View Students & Dashboard", description: "View student directory, batches, and overview metrics", permissionKey: "students.view" },
            { key: "create", label: "Create & Onboard Students", description: "Create individual or batch students and send invitations", permissionKey: "students.create" },
            { key: "edit", label: "Edit Students & Status", description: "Update student details, courses, batches, mentors, and account status", permissionKey: "students.edit" },
            { key: "tasks.manage", label: "Manage Tasks & Evaluations", description: "Create tasks, review submissions, request revisions, and grade", permissionKey: "students.tasks.manage" },
            { key: "attendance.manage", label: "Manage Student Attendance", description: "Mark attendance, correct records, and review correction requests", permissionKey: "students.attendance.manage" },
            { key: "meetings.manage", label: "Manage Student Meetings", description: "Schedule, reschedule, cancel meetings, and upload notes/recordings", permissionKey: "students.meetings.manage" },
            { key: "resources.manage", label: "Manage Learning Resources", description: "Upload and organize course/batch learning materials", permissionKey: "students.resources.manage" },
            { key: "announcements.manage", label: "Publish Announcements", description: "Publish announcements and notifications to students", permissionKey: "students.announcements.manage" },
            { key: "support.manage", label: "Manage Support Tickets", description: "Respond to and resolve student support tickets", permissionKey: "students.support.manage" },
            { key: "export", label: "Export Student Reports", description: "Export attendance and progress reports", permissionKey: "students.export" },
            { key: "delete", label: "Delete Student Records", description: "Remove student records", permissionKey: "students.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "GraduationCap", order: 30.6 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "certificates",
        name: "Certificate Management",
        description: "Instant certificate generation, service & pricing configuration, Razorpay payments, QR verification, revocations, and financial reports.",
        category: "HR & Recruitment",
        parentResource: null,
        route: "/admin/certificates",
        routePatterns: ["/admin/certificates"],
        employeeRoute: "/employee/workspace/certificates",
        requiredViewPermission: "certificates.view",
        availableActions: [
            { key: "view", label: "View Dashboard & Applications", description: "View certificate dashboard, applications, and issued certificates", permissionKey: "certificates.view" },
            { key: "config", label: "Configure Services & Pricing", description: "Create and edit categories, services, durations, pricing, templates, and terms", permissionKey: "certificates.config", isSensitive: true },
            { key: "edit", label: "Manage Applications & Corrections", description: "Review applications and approve or reject correction requests", permissionKey: "certificates.edit" },
            { key: "regenerate", label: "Issue & Regenerate Certificates", description: "Manually trigger or retry certificate PDF generation", permissionKey: "certificates.regenerate" },
            { key: "revoke", label: "Revoke Certificates", description: "Revoke issued certificates with mandatory audit reason", permissionKey: "certificates.revoke", isSensitive: true },
            { key: "payment.view", label: "View Financial Register", description: "View payment transactions and revenue reports", permissionKey: "certificates.payment.view", isSensitive: true },
            { key: "refund", label: "Process Refunds", description: "Initiate Razorpay refunds for captured certificate payments", permissionKey: "certificates.refund", isSensitive: true },
            { key: "export", label: "Export Reports", description: "Export certificate and financial records to Excel", permissionKey: "certificates.export" },
            { key: "audit", label: "View Audit & Webhook Logs", description: "Inspect certificate audit logs and Razorpay webhook events", permissionKey: "certificates.audit", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Award", order: 30.8 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "offer_letters",
        name: "Internship Offer Letters",
        description: "Shareable internship registration links, enrolled intern management, course/duration/slot configuration, and offer letter PDF issuance.",
        category: "Training & Certification",
        parentResource: "certificates",
        route: "/admin/offer-letters",
        routePatterns: ["/admin/offer-letters"],
        employeeRoute: "/employee/workspace/offer_letters",
        requiredViewPermission: "offer_letters.view",
        availableActions: [
            { key: "view", label: "View Offer Letters & Applications", description: "View internship offer letter applications, config, and issued PDFs", permissionKey: "offer_letters.view" },
            { key: "config", label: "Configure Offer Letter Settings", description: "Manage internship courses, durations, time slots, and application toggles", permissionKey: "offer_letters.config", isSensitive: true },
            { key: "edit", label: "Manage & Issue Offer Letters", description: "Create direct offers, update statuses, and mark internship completion", permissionKey: "offer_letters.edit" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "FileText", order: 30.9 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "employees",
        name: "Employee Management",
        description: "Enterprise employee directory, profiles, corporate details, and project assignments.",
        category: "HR & Recruitment",
        parentResource: null,
        route: "/admin/employees",
        routePatterns: ["/admin/employees", "/admin/employees/:id", "/admin/employees/:id/access"],
        employeeRoute: "/employee/workspace/employees",
        requiredViewPermission: "employees.view",
        availableActions: [
            { key: "view", label: "View Employees", description: "Browse basic employee directory (non-sensitive fields)", permissionKey: "employees.view" },
            { key: "create", label: "Create Employees", description: "Onboard new employees and send activation invites", permissionKey: "employees.create", isSensitive: true },
            { key: "edit", label: "Edit Employees", description: "Update employee profiles and project assignments", permissionKey: "employees.edit", isSensitive: true },
            { key: "delete", label: "Delete Employees", description: "Remove employee profiles", permissionKey: "employees.delete", isSensitive: true },
            { key: "view_sensitive", label: "View Private HR Fields", description: "View salary, home address, emergency contacts, and HR notes", permissionKey: "employees.view_sensitive", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Briefcase", order: 31 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "departments",
        name: "Department Management",
        description: "Organizational departments, department heads, and team structure.",
        category: "HR & Recruitment",
        parentResource: "employees",
        route: "/admin/departments",
        routePatterns: ["/admin/departments"],
        employeeRoute: "/employee/workspace/departments",
        requiredViewPermission: "departments.view",
        availableActions: [
            { key: "view", label: "View Departments", description: "View company departments", permissionKey: "departments.view" },
            { key: "create", label: "Create Departments", description: "Create organizational departments", permissionKey: "departments.create" },
            { key: "edit", label: "Edit Departments", description: "Update department leads and details", permissionKey: "departments.edit" },
            { key: "delete", label: "Delete Departments", description: "Remove departments", permissionKey: "departments.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Landmark", order: 32 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "attendance",
        name: "Attendance Management",
        description: "Employee shift check-in/check-out records, working hours, and attendance logs.",
        category: "HR & Recruitment",
        parentResource: "employees",
        route: "/admin/attendance",
        routePatterns: ["/admin/attendance"],
        employeeRoute: "/employee/workspace/attendance",
        requiredViewPermission: "attendance.view",
        availableActions: [
            { key: "view", label: "View Attendance", description: "View own attendance (or all if global scope granted)", permissionKey: "attendance.view" },
            { key: "create", label: "Log Attendance", description: "Create or record shift attendance entries", permissionKey: "attendance.create" },
            { key: "edit", label: "Edit Attendance", description: "Adjust check-in/out records", permissionKey: "attendance.edit" },
            { key: "delete", label: "Delete Attendance", description: "Remove attendance records", permissionKey: "attendance.delete", isSensitive: true },
            { key: "view_all_records", label: "View All Employee Attendance", description: "View attendance logs across the organization", permissionKey: "attendance.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Clock", order: 33 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "leave",
        name: "Leave Management",
        description: "Time-off requests, leave balances, and approval workflows.",
        category: "HR & Recruitment",
        parentResource: "employees",
        route: "/admin/leave",
        routePatterns: ["/admin/leave"],
        employeeRoute: "/employee/workspace/leave",
        requiredViewPermission: "leave.view",
        availableActions: [
            { key: "view", label: "View Leave Requests", description: "View own leave requests (or all with global scope)", permissionKey: "leave.view" },
            { key: "create", label: "Submit Leave Request", description: "Create leave requests", permissionKey: "leave.create" },
            { key: "approve", label: "Approve / Reject Leave", description: "Review and approve or reject employee leave requests", permissionKey: "leave.approve", isSensitive: true },
            { key: "delete", label: "Delete Leave Requests", description: "Delete leave records", permissionKey: "leave.delete", isSensitive: true },
            { key: "view_all_records", label: "View All Leave Requests", description: "View leave requests across all staff", permissionKey: "leave.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "CalendarDays", order: 34 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== COMMUNICATION ====================
    {
        resourceKey: "meetings",
        name: "Meetings",
        description: "Scheduled team and client meetings, video links, and invitations.",
        category: "Communication",
        parentResource: null,
        route: "/admin/meetings",
        routePatterns: ["/admin/meetings"],
        employeeRoute: "/employee/workspace/meetings",
        requiredViewPermission: "meetings.view",
        availableActions: [
            { key: "view", label: "View Meetings", description: "View invited meetings (or all with global scope)", permissionKey: "meetings.view" },
            { key: "create", label: "Schedule Meetings", description: "Create meetings and dispatch invites", permissionKey: "meetings.create" },
            { key: "edit", label: "Edit Meetings", description: "Reschedule or update meeting participants", permissionKey: "meetings.edit" },
            { key: "delete", label: "Cancel / Delete Meetings", description: "Remove scheduled meetings", permissionKey: "meetings.delete" },
            { key: "view_all_records", label: "View All Meetings", description: "View all organization meetings", permissionKey: "meetings.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Video", order: 40 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "calendar",
        name: "Calendar",
        description: "Unified schedule calendar for milestones, meetings, and deadlines.",
        category: "Communication",
        parentResource: "meetings",
        route: "/admin/calendar",
        routePatterns: ["/admin/calendar"],
        employeeRoute: "/employee/workspace/calendar",
        requiredViewPermission: "calendar.view",
        availableActions: [
            { key: "view", label: "View Calendar", description: "View organizational schedule calendar", permissionKey: "calendar.view" },
            { key: "manage", label: "Manage Calendar Events", description: "Create or modify calendar events", permissionKey: "calendar.manage" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Calendar", order: 41 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "messages",
        name: "Email & Contact Messages",
        description: "Inbound contact inbox, client communications, and message status tracking.",
        category: "Communication",
        parentResource: null,
        route: "/admin/messages",
        routePatterns: ["/admin/messages"],
        employeeRoute: "/employee/workspace/messages",
        requiredViewPermission: "messages.view",
        availableActions: [
            { key: "view", label: "View Messages", description: "Read inbound contact and email messages", permissionKey: "messages.view" },
            { key: "reply", label: "Manage & Mark Replied", description: "Mark messages read/replied and manage status", permissionKey: "messages.reply" },
            { key: "delete", label: "Delete Messages", description: "Delete contact messages", permissionKey: "messages.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "MessageSquare", order: 42 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "support",
        name: "Support Tickets",
        description: "Client and internal helpdesk support tickets, triage, and resolution tracking.",
        category: "Communication",
        parentResource: null,
        route: "/admin/support",
        routePatterns: ["/admin/support"],
        employeeRoute: "/employee/workspace/support",
        requiredViewPermission: "support.view",
        availableActions: [
            { key: "view", label: "View Tickets", description: "View assigned/submitted support tickets", permissionKey: "support.view" },
            { key: "edit", label: "Update & Resolve Tickets", description: "Change ticket status, priority, and assignments", permissionKey: "support.edit" },
            { key: "delete", label: "Delete Tickets", description: "Delete support tickets", permissionKey: "support.delete", isSensitive: true },
            { key: "view_all_records", label: "View All Support Tickets", description: "View all client and internal support tickets", permissionKey: "support.view_all_records", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "LifeBuoy", order: 43 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== FINANCE & LEGAL ====================
    {
        resourceKey: "invoices",
        name: "Invoices",
        description: "Client billing invoices, tax calculations, due dates, and payment status.",
        category: "Finance & Legal",
        parentResource: null,
        route: "/admin/invoices",
        routePatterns: ["/admin/invoices"],
        employeeRoute: "/employee/workspace/invoices",
        requiredViewPermission: "invoices.view",
        availableActions: [
            { key: "view", label: "View Invoices", description: "View issued and draft client invoices", permissionKey: "invoices.view" },
            { key: "create", label: "Create Invoices", description: "Generate new client invoices", permissionKey: "invoices.create" },
            { key: "edit", label: "Edit Invoices", description: "Modify invoice line items and status", permissionKey: "invoices.edit" },
            { key: "delete", label: "Delete Invoices", description: "Void or delete invoices", permissionKey: "invoices.delete", isSensitive: true },
            { key: "export", label: "Export Financial Reports", description: "Export invoice and billing ledgers", permissionKey: "invoices.export", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "FileSpreadsheet", order: 50 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "payments",
        name: "Payments",
        description: "Payment transactions, settlement confirmations, and invoice reconciliation.",
        category: "Finance & Legal",
        parentResource: "invoices",
        route: "/admin/payments",
        routePatterns: ["/admin/payments"],
        employeeRoute: "/employee/workspace/payments",
        requiredViewPermission: "payments.view",
        availableActions: [
            { key: "view", label: "View Payments", description: "View incoming payment transactions", permissionKey: "payments.view" },
            { key: "create", label: "Record Payments", description: "Log new payment settlements", permissionKey: "payments.create" },
            { key: "edit", label: "Edit Payments", description: "Modify payment statuses", permissionKey: "payments.edit" },
            { key: "delete", label: "Delete Payments", description: "Remove payment entries", permissionKey: "payments.delete", isSensitive: true },
            { key: "export", label: "Export Payments", description: "Export payment settlement logs", permissionKey: "payments.export", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "CreditCard", order: 51 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "proposals",
        name: "Proposals",
        description: "Client project proposals, estimates, and commercial scope documents.",
        category: "Finance & Legal",
        parentResource: null,
        route: "/admin/proposals",
        routePatterns: ["/admin/proposals"],
        employeeRoute: "/employee/workspace/proposals",
        requiredViewPermission: "proposals.view",
        availableActions: [
            { key: "view", label: "View Proposals", description: "View commercial proposals", permissionKey: "proposals.view" },
            { key: "create", label: "Create Proposals", description: "Draft new client proposals", permissionKey: "proposals.create" },
            { key: "edit", label: "Edit Proposals", description: "Update proposal terms and status", permissionKey: "proposals.edit" },
            { key: "delete", label: "Delete Proposals", description: "Delete proposals", permissionKey: "proposals.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "PenTool", order: 52 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "contracts",
        name: "Contracts",
        description: "Master service agreements, SOWs, and legal client contracts.",
        category: "Finance & Legal",
        parentResource: null,
        route: "/admin/contracts",
        routePatterns: ["/admin/contracts"],
        employeeRoute: "/employee/workspace/contracts",
        requiredViewPermission: "contracts.view",
        availableActions: [
            { key: "view", label: "View Contracts", description: "View client contracts and agreements", permissionKey: "contracts.view" },
            { key: "create", label: "Create Contracts", description: "Create legal contracts", permissionKey: "contracts.create" },
            { key: "edit", label: "Edit Contracts", description: "Update contract terms and statuses", permissionKey: "contracts.edit" },
            { key: "delete", label: "Delete Contracts", description: "Delete contract records", permissionKey: "contracts.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "ScrollText", order: 53 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== ASSETS & REPORTING ====================
    {
        resourceKey: "files",
        name: "Files & Assets",
        description: "Enterprise document repository, asset previews, uploads, and secure file downloads.",
        category: "Assets & Reporting",
        parentResource: null,
        route: "/admin/files",
        routePatterns: ["/admin/files"],
        employeeRoute: "/employee/workspace/files",
        requiredViewPermission: "files.view",
        availableActions: [
            { key: "view", label: "View Files", description: "Browse enterprise files and deliverable assets", permissionKey: "files.view" },
            { key: "upload", label: "Upload Files", description: "Upload new documents and assets", permissionKey: "files.upload" },
            { key: "download", label: "Download Files", description: "Download protected assets", permissionKey: "files.download" },
            { key: "delete", label: "Delete Files", description: "Permanently remove stored assets", permissionKey: "files.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "FolderOpen", order: 60 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "reports",
        name: "Reports",
        description: "Cross-module operational, financial, and attendance reports.",
        category: "Assets & Reporting",
        parentResource: null,
        route: "/admin/reports",
        routePatterns: ["/admin/reports"],
        employeeRoute: "/employee/workspace/reports",
        requiredViewPermission: "reports.view",
        availableActions: [
            { key: "view", label: "View Reports", description: "View aggregated operational reports", permissionKey: "reports.view" },
            { key: "export", label: "Export Reports", description: "Export report datasets", permissionKey: "reports.export" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "LineChart", order: 61 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "analytics",
        name: "Analytics",
        description: "Executive telemetry, funnel conversion metrics, and infrastructure health.",
        category: "Assets & Reporting",
        parentResource: null,
        route: "/admin/analytics",
        routePatterns: ["/admin/analytics"],
        employeeRoute: "/employee/workspace/analytics",
        requiredViewPermission: "analytics.view",
        availableActions: [
            { key: "view", label: "View Analytics", description: "Inspect system analytics and telemetry", permissionKey: "analytics.view" },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "PieChart", order: 62 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== WEBSITE CMS ====================
    {
        resourceKey: "blog",
        name: "Blog Management",
        description: "Editorial blog articles, drafts, publishing controls, and SEO metadata.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/blog",
        routePatterns: ["/admin/blog"],
        employeeRoute: "/employee/workspace/blog",
        requiredViewPermission: "blog.view",
        availableActions: [
            { key: "view", label: "View Blog Posts", description: "Read draft and published blog articles", permissionKey: "blog.view" },
            { key: "create", label: "Create Blog Posts", description: "Write new blog articles", permissionKey: "blog.create" },
            { key: "edit", label: "Edit Blog Posts", description: "Modify article content and tags", permissionKey: "blog.edit" },
            { key: "publish", label: "Publish Blog Posts", description: "Publish or unpublish articles to live site", permissionKey: "blog.publish" },
            { key: "delete", label: "Delete Blog Posts", description: "Delete blog posts", permissionKey: "blog.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "PenBox", order: 70 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "portfolio",
        name: "Portfolio Management",
        description: "Public showcase portfolio items, client deliverables, and visuals.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/portfolio",
        routePatterns: ["/admin/portfolio"],
        employeeRoute: "/employee/workspace/portfolio",
        requiredViewPermission: "portfolio.view",
        availableActions: [
            { key: "view", label: "View Portfolio", description: "View portfolio showcase entries", permissionKey: "portfolio.view" },
            { key: "create", label: "Create Portfolio Items", description: "Add new portfolio items", permissionKey: "portfolio.create" },
            { key: "edit", label: "Edit Portfolio Items", description: "Modify portfolio items", permissionKey: "portfolio.edit" },
            { key: "delete", label: "Delete Portfolio Items", description: "Delete portfolio items", permissionKey: "portfolio.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "FolderHeart", order: 71 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "case_studies",
        name: "Case Studies",
        description: "Technical case studies, architecture writeups, and customer outcomes.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/case-studies",
        routePatterns: ["/admin/case-studies"],
        employeeRoute: "/employee/workspace/case_studies",
        requiredViewPermission: "case_studies.view",
        availableActions: [
            { key: "view", label: "View Case Studies", description: "Read case studies", permissionKey: "case_studies.view" },
            { key: "create", label: "Create Case Studies", description: "Author new case studies", permissionKey: "case_studies.create" },
            { key: "edit", label: "Edit Case Studies", description: "Edit existing case studies", permissionKey: "case_studies.edit" },
            { key: "delete", label: "Delete Case Studies", description: "Delete case studies", permissionKey: "case_studies.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Briefcase", order: 72 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "services",
        name: "Services Management",
        description: "Company service offerings, capabilities, and landing page details.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/services",
        routePatterns: ["/admin/services"],
        employeeRoute: "/employee/workspace/services",
        requiredViewPermission: "services.view",
        availableActions: [
            { key: "view", label: "View Services", description: "View service catalog", permissionKey: "services.view" },
            { key: "create", label: "Create Services", description: "Add new services", permissionKey: "services.create" },
            { key: "edit", label: "Edit Services", description: "Update service details", permissionKey: "services.edit" },
            { key: "delete", label: "Delete Services", description: "Delete services", permissionKey: "services.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "LayoutTemplate", order: 73 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "pricing",
        name: "Pricing & Plans",
        description: "Public pricing plans, engagement tiers, and currency exchange rates.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/pricing",
        routePatterns: ["/admin/pricing"],
        employeeRoute: "/employee/workspace/pricing",
        requiredViewPermission: "pricing.view",
        availableActions: [
            { key: "view", label: "View Pricing & Currencies", description: "View pricing tiers and currencies", permissionKey: "pricing.view" },
            { key: "create", label: "Create Pricing Plans", description: "Create pricing tiers or currencies", permissionKey: "pricing.create" },
            { key: "edit", label: "Edit Pricing Plans", description: "Update pricing tiers, order, and rates", permissionKey: "pricing.edit" },
            { key: "delete", label: "Delete Pricing Plans", description: "Delete pricing tiers or currencies", permissionKey: "pricing.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "Coins", order: 74 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    {
        resourceKey: "media",
        name: "Media Library",
        description: "CMS image & asset library, uploads, and media downloads.",
        category: "Website CMS",
        parentResource: null,
        route: "/admin/media",
        routePatterns: ["/admin/media"],
        employeeRoute: "/employee/workspace/media",
        requiredViewPermission: "media.view",
        availableActions: [
            { key: "view", label: "View Media Library", description: "Browse uploaded CMS media assets", permissionKey: "media.view" },
            { key: "upload", label: "Upload Media", description: "Upload new images and media", permissionKey: "media.upload" },
            { key: "download", label: "Download Media", description: "Download media files", permissionKey: "media.download" },
            { key: "delete", label: "Delete Media", description: "Remove media items", permissionKey: "media.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: true, icon: "ImageIcon", order: 75 },
        isSuperAdminOnly: false,
        isActive: true,
    },
    // ==================== SYSTEM & SECURITY (SUPER ADMIN PROTECTED) ====================
    {
        resourceKey: "users",
        name: "User Accounts & Roles",
        description: "Root user accounts, role assignments, and account activation controls. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/users",
        routePatterns: ["/admin/users"],
        employeeRoute: "/admin/users",
        requiredViewPermission: "users.view",
        availableActions: [
            { key: "view", label: "View Users", description: "View system user accounts", permissionKey: "users.view", isSensitive: true },
            { key: "edit", label: "Manage User Roles & Status", description: "Update user roles and account status", permissionKey: "users.edit", isSensitive: true },
            { key: "delete", label: "Delete Users", description: "Delete root user accounts", permissionKey: "users.delete", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "Users", order: 90 },
        isSuperAdminOnly: true,
        isActive: true,
    },
    {
        resourceKey: "roles",
        name: "Role Policies (RBAC)",
        description: "System role definitions and baseline policy bindings. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/roles",
        routePatterns: ["/admin/roles"],
        employeeRoute: "/admin/roles",
        requiredViewPermission: "roles.view",
        availableActions: [
            { key: "view", label: "View Roles", description: "View system role policies", permissionKey: "roles.view", isSensitive: true },
            { key: "manage", label: "Manage Roles", description: "Create, modify, and delete RBAC roles", permissionKey: "roles.manage", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "ShieldCheck", order: 91 },
        isSuperAdminOnly: true,
        isActive: true,
    },
    {
        resourceKey: "permissions",
        name: "Permission Registry",
        description: "Centralized security resource registry and permission directives. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/permissions",
        routePatterns: ["/admin/permissions"],
        employeeRoute: "/admin/permissions",
        requiredViewPermission: "permissions.view",
        availableActions: [
            { key: "view", label: "View Permission Registry", description: "Inspect registered security resources", permissionKey: "permissions.view", isSensitive: true },
            { key: "manage", label: "Manage Employee Permissions", description: "Assign and revoke employee page access", permissionKey: "permissions.manage", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "Key", order: 92 },
        isSuperAdminOnly: true,
        isActive: true,
    },
    {
        resourceKey: "backup",
        name: "Export & Backups",
        description: "Master Excel exports, database snapshots, and emergency disaster recovery. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/backup",
        routePatterns: ["/admin/backup"],
        employeeRoute: "/admin/backup",
        requiredViewPermission: "backup.export",
        availableActions: [
            { key: "export", label: "Export Master Data", description: "Download full Excel system export", permissionKey: "backup.export", isSensitive: true },
            { key: "snapshot", label: "Create Backup Snapshot", description: "Export full database JSON snapshot", permissionKey: "backup.snapshot", isSensitive: true },
            { key: "restore", label: "Restore Backup", description: "Restore database from snapshot", permissionKey: "backup.restore", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "Database", order: 93 },
        isSuperAdminOnly: true,
        isActive: true,
    },
    {
        resourceKey: "settings",
        name: "System Settings",
        description: "Global site settings, maintenance mode, and security configurations. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/settings",
        routePatterns: ["/admin/settings"],
        employeeRoute: "/admin/settings",
        requiredViewPermission: "settings.view",
        availableActions: [
            { key: "view", label: "View Settings", description: "View site and security settings", permissionKey: "settings.view", isSensitive: true },
            { key: "edit", label: "Modify Settings", description: "Update global configuration and maintenance mode", permissionKey: "settings.edit", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "Settings", order: 94 },
        isSuperAdminOnly: true,
        isActive: true,
    },
    {
        resourceKey: "audit_logs",
        name: "Security Audit Logs",
        description: "Immutable system security and access audit trail. Protected for Super Admin only.",
        category: "System & Security",
        parentResource: null,
        route: "/admin/audit-logs",
        routePatterns: ["/admin/audit-logs"],
        employeeRoute: "/admin/audit-logs",
        requiredViewPermission: "audit_logs.view",
        availableActions: [
            { key: "view", label: "View Audit Logs", description: "Inspect authentication and permission audit logs", permissionKey: "audit_logs.view", isSensitive: true },
        ],
        visibility: { showInAdminSidebar: true, showInEmployeePanel: false, icon: "History", order: 95 },
        isSuperAdminOnly: true,
        isActive: true,
    },
];
function validatePermissionRegistry(registry = exports.PERMISSION_RESOURCE_REGISTRY) {
    const errors = [];
    const seenKeys = new Set();
    const seenRoutes = new Set();
    const seenPermissionKeys = new Set();
    const allKeys = new Set(registry.map((r) => r.resourceKey));
    for (const res of registry) {
        if (!res.resourceKey || !/^[a-z0-9_]+$/.test(res.resourceKey)) {
            errors.push(`Invalid resourceKey '${res.resourceKey}': must be lowercase alphanumeric/underscore.`);
        }
        if (seenKeys.has(res.resourceKey)) {
            errors.push(`Duplicate resourceKey detected: '${res.resourceKey}'`);
        }
        seenKeys.add(res.resourceKey);
        if (seenRoutes.has(res.route)) {
            errors.push(`Duplicate route detected: '${res.route}'`);
        }
        seenRoutes.add(res.route);
        if (res.parentResource && !allKeys.has(res.parentResource)) {
            errors.push(`Resource '${res.resourceKey}' references unknown parentResource '${res.parentResource}'`);
        }
        if (!Array.isArray(res.availableActions) || res.availableActions.length === 0) {
            errors.push(`Resource '${res.resourceKey}' must declare at least one available action.`);
        }
        const actionPermKeys = new Set();
        for (const act of res.availableActions) {
            if (!act.permissionKey) {
                errors.push(`Resource '${res.resourceKey}' has an action '${act.key}' missing permissionKey.`);
                continue;
            }
            if (seenPermissionKeys.has(act.permissionKey)) {
                errors.push(`Duplicate permissionKey detected across registry: '${act.permissionKey}'`);
            }
            seenPermissionKeys.add(act.permissionKey);
            actionPermKeys.add(act.permissionKey);
        }
        if (!actionPermKeys.has(res.requiredViewPermission)) {
            errors.push(`Resource '${res.resourceKey}' requiredViewPermission '${res.requiredViewPermission}' is not present in availableActions.`);
        }
    }
    return { valid: errors.length === 0, errors };
}
function getResourceByKey(resourceKey) {
    return exports.PERMISSION_RESOURCE_REGISTRY.find((r) => r.resourceKey === resourceKey.toLowerCase());
}
function getAllValidPermissionKeys() {
    const keys = new Set();
    for (const res of exports.PERMISSION_RESOURCE_REGISTRY) {
        for (const act of res.availableActions) {
            keys.add(act.permissionKey);
        }
    }
    return keys;
}
function getDelegablePermissionKeys() {
    const keys = new Set();
    for (const res of exports.PERMISSION_RESOURCE_REGISTRY) {
        if (res.isSuperAdminOnly || !res.isActive)
            continue;
        for (const act of res.availableActions) {
            keys.add(act.permissionKey);
        }
    }
    return keys;
}
/**
 * Matches a route path (e.g. /admin/careers/123/applications) to its registered resource.
 */
function matchRoutePattern(pattern, pathname) {
    const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
    const cleanPattern = pattern.replace(/\/+$/, "") || "/";
    if (cleanPattern === cleanPath)
        return true;
    const patternParts = cleanPattern.split("/");
    const pathParts = cleanPath.split("/");
    if (patternParts.length !== pathParts.length)
        return false;
    return patternParts.every((seg, idx) => {
        if (seg.startsWith(":") || (seg.startsWith("[") && seg.endsWith("]"))) {
            return pathParts[idx].length > 0;
        }
        return seg === pathParts[idx];
    });
}
function findResourceByAdminPath(pathname) {
    for (const res of exports.PERMISSION_RESOURCE_REGISTRY) {
        if (res.routePatterns.some((pattern) => matchRoutePattern(pattern, pathname))) {
            return res;
        }
    }
    return undefined;
}
/**
 * Synchronizes the code-level centralized registry into MongoDB PermissionResource collection.
 * Enforces registry integrity validation before persisting.
 */
async function syncPermissionRegistryToDB() {
    const validation = validatePermissionRegistry();
    if (!validation.valid) {
        const msg = `[RBAC Registry Integrity Error]\n${validation.errors.join("\n")}`;
        console.error(msg);
        if (process.env.NODE_ENV !== "production") {
            throw new Error(msg);
        }
        return;
    }
    const registeredKeys = exports.PERMISSION_RESOURCE_REGISTRY.map((r) => r.resourceKey);
    await Promise.all(exports.PERMISSION_RESOURCE_REGISTRY.map((def) => permission_resource_model_js_1.PermissionResource.findOneAndUpdate({ resourceKey: def.resourceKey }, {
        $set: {
            name: def.name,
            description: def.description,
            category: def.category,
            parentResource: def.parentResource,
            route: def.route,
            routePatterns: def.routePatterns,
            employeeRoute: def.employeeRoute,
            availableActions: def.availableActions,
            requiredViewPermission: def.requiredViewPermission,
            visibility: def.visibility,
            isSuperAdminOnly: def.isSuperAdminOnly,
            isActive: def.isActive,
        },
    }, { upsert: true, new: true })));
    // Deactivate any stale DB resources no longer in the centralized registry
    await permission_resource_model_js_1.PermissionResource.updateMany({ resourceKey: { $nin: registeredKeys }, isActive: true }, { $set: { isActive: false } });
    console.log(`✅ Synchronized ${exports.PERMISSION_RESOURCE_REGISTRY.length} dynamic permission resources to MongoDB.`);
}
