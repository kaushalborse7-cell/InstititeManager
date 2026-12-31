import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import type { PermissionKey, UserRole } from './permissions';

export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: PermissionKey;
  keywords?: string[];
  description?: string;
}

export interface NavGroupConfig {
  id: string;
  label: string;
  icon?: LucideIcon;
  items: NavItemConfig[];
}

function buildAttendanceNavItems(basePath: string, prefix: string): NavItemConfig[] {
  return [
    {
      id: `${prefix}-attendance-daily`,
      label: 'Daily Attendance',
      path: `${basePath}?tab=daily`,
      icon: CalendarCheck2,
      description: 'Sessions, rosters, draft saving, and finalization',
      keywords: ['attendance', 'daily', 'roster', 'sessions'],
    },
    {
      id: `${prefix}-attendance-register`,
      label: 'Attendance Register',
      path: `${basePath}?tab=register`,
      icon: ClipboardList,
      description: 'Attendance history, corrections, and summaries',
      keywords: ['attendance', 'register', 'history', 'correction'],
    },
    {
      id: `${prefix}-attendance-leaves`,
      label: 'Leave & Exceptions',
      path: `${basePath}?tab=leaves`,
      icon: CalendarDays,
      description: 'Student leave requests and approvals',
      keywords: ['attendance', 'leave', 'exceptions'],
    },
    {
      id: `${prefix}-attendance-late`,
      label: 'Late Entries',
      path: `${basePath}?tab=late`,
      icon: Clock,
      description: 'Late arrival recording and summary',
      keywords: ['attendance', 'late', 'arrival'],
    },
    {
      id: `${prefix}-attendance-alerts`,
      label: 'Absence Alerts',
      path: `${basePath}?tab=alerts`,
      icon: AlertTriangle,
      description: 'Absence notification status and retries',
      keywords: ['attendance', 'alerts', 'absence'],
    },
    {
      id: `${prefix}-attendance-rules`,
      label: 'Attendance Rules',
      path: `${basePath}?tab=rules`,
      icon: SlidersHorizontal,
      description: 'Attendance thresholds, windows, and working days',
      keywords: ['attendance', 'rules', 'settings'],
    },
  ];
}

export const ADMIN_NAVIGATION: NavGroupConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      {
        id: 'admin-dashboard',
        label: 'Dashboard',
        path: '/admin/dashboard',
        icon: LayoutDashboard,
        description: 'Institute summary and analytics',
        keywords: ['home', 'overview', 'kpi'],
      },
    ],
  },
  {
    id: 'people',
    label: 'People',
    icon: Users,
    items: [
      {
        id: 'admin-admissions',
        label: 'Admissions',
        path: '/admin/admissions',
        icon: UserPlus,
        permission: 'admissions.manage',
        description: 'Enquiries, follow-ups, demos, and admissions',
        keywords: ['enquiry', 'demo', 'registration'],
      },
      {
        id: 'admin-students',
        label: 'Students',
        path: '/admin/students',
        icon: GraduationCap,
        permission: 'students.manage',
        description: 'Student directory, profiles, and documents',
        keywords: ['directory', 'learners', 'profiles'],
      },
      {
        id: 'admin-staff',
        label: 'Staff & Teachers',
        path: '/admin/staff',
        icon: UsersRound,
        permission: 'staff.manage',
        description: 'Faculty, staff assignments, and leaves',
        keywords: ['faculty', 'teachers', 'leave'],
      },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: IndianRupee,
    items: [
      {
        id: 'admin-fees',
        label: 'Fee Management',
        path: '/admin/fees',
        icon: IndianRupee,
        permission: 'fees.manage',
        description: 'Fee plans, collections, dues, and receipts',
        keywords: ['payments', 'dues', 'receipts', 'instalments'],
      },
    ],
  },
  {
    id: 'academics',
    label: 'Academics',
    icon: BookOpen,
    items: [
      {
        id: 'admin-batches',
        label: 'Batches & Classes',
        path: '/admin/batches',
        icon: BookOpen,
        permission: 'batches.manage',
        description: 'Batches, subjects, classrooms, and academic years',
        keywords: ['classes', 'rooms', 'subjects'],
      },
      {
        id: 'admin-timetable',
        label: 'Timetable',
        path: '/admin/timetable',
        icon: CalendarDays,
        permission: 'timetable.manage',
        description: 'Lecture, exam, teacher, and room schedules',
        keywords: ['schedule', 'lectures', 'calendar'],
      },
      {
        id: 'admin-learning',
        label: 'Learning Management',
        path: '/admin/learning',
        icon: NotebookPen,
        permission: 'learning.manage',
        description: 'Study materials, homework, submissions, and doubts',
        keywords: ['notes', 'homework', 'materials', 'doubts'],
      },
      {
        id: 'admin-examinations',
        label: 'Examinations',
        path: '/admin/examinations',
        icon: ClipboardList,
        permission: 'examinations.manage',
        description: 'Tests, question papers, marks entry, and results',
        keywords: ['exams', 'marks', 'results', 'tests'],
      },
      {
        id: 'admin-performance',
        label: 'Performance',
        path: '/admin/performance',
        icon: TrendingUp,
        permission: 'performance.view_all',
        description: 'Student, batch, subject, and attendance trends',
        keywords: ['analytics', 'progress', 'scores'],
      },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: UserCheck,
    items: buildAttendanceNavItems('/admin/attendance', 'admin').map((item) => ({
      ...item,
      permission: 'attendance.manage' as PermissionKey,
    })),
  },
  {
    id: 'communication',
    label: 'Communication',
    icon: MessageSquare,
    items: [
      {
        id: 'admin-communication',
        label: 'Communication',
        path: '/admin/communication',
        icon: MessageSquare,
        permission: 'communication.manage',
        description: 'Announcements, WhatsApp alerts, and PTMs',
        keywords: ['whatsapp', 'notices', 'ptm', 'alerts'],
      },
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: BarChart3,
    items: [
      {
        id: 'admin-reports',
        label: 'Reports',
        path: '/admin/reports',
        icon: BarChart3,
        permission: 'reports.manage',
        description: 'Operational, fee, attendance, and academic exports',
        keywords: ['pdf', 'excel', 'export'],
      },
    ],
  },
  {
    id: 'system',
    label: 'Settings',
    icon: Settings,
    items: [
      {
        id: 'admin-settings',
        label: 'Settings',
        path: '/admin/settings',
        icon: Settings,
        permission: 'settings.institute',
        description: 'Institute details, branding, roles, and preferences',
        keywords: ['configuration', 'branding', 'roles'],
      },
    ],
  },
];

export const TEACHER_NAVIGATION: NavGroupConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      {
        id: 'teacher-dashboard',
        label: 'Dashboard',
        path: '/teacher/dashboard',
        icon: LayoutDashboard,
        description: 'Teaching overview and schedule',
      },
    ],
  },
  {
    id: 'academics',
    label: 'Academics',
    icon: BookOpen,
    items: [
      {
        id: 'teacher-batches',
        label: 'My Batches',
        path: '/teacher/batches',
        icon: Users,
        description: 'Assigned batches and classes',
      },
      {
        id: 'teacher-timetable',
        label: 'My Timetable',
        path: '/teacher/timetable',
        icon: CalendarDays,
        description: 'Personal lecture and exam schedule',
      },
      {
        id: 'teacher-materials',
        label: 'Study Materials',
        path: '/teacher/study-materials',
        icon: BookOpen,
        description: 'Share notes and external links',
      },
      {
        id: 'teacher-homework',
        label: 'Homework',
        path: '/teacher/homework',
        icon: NotebookPen,
        description: 'Assign and review homework',
      },
      {
        id: 'teacher-examinations',
        label: 'Examinations',
        path: '/teacher/examinations',
        icon: ClipboardList,
        description: 'Manage assigned exams and question papers',
      },
      {
        id: 'teacher-marks',
        label: 'Marks Entry',
        path: '/teacher/marks-entry',
        icon: ClipboardCheck,
        description: 'Enter and verify student marks',
      },
      {
        id: 'teacher-performance',
        label: 'Student Performance',
        path: '/teacher/performance',
        icon: TrendingUp,
        description: 'Analyze batch and student progress',
      },
      {
        id: 'teacher-doubts',
        label: 'Student Doubts',
        path: '/teacher/doubts',
        icon: HelpCircle,
        description: 'Respond to student questions',
      },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: UserCheck,
    items: buildAttendanceNavItems('/teacher/attendance', 'teacher'),
  },
  {
    id: 'communication',
    label: 'Communication',
    icon: MessageSquare,
    items: [
      {
        id: 'teacher-notices',
        label: 'Notices',
        path: '/teacher/notices',
        icon: Megaphone,
        description: 'Announcements and batch notices',
      },
      {
        id: 'teacher-ptm',
        label: 'Parent Meetings',
        path: '/teacher/parent-meetings',
        icon: MessageSquare,
        description: 'PTM schedule and reminders',
      },
    ],
  },
  {
    id: 'personal',
    label: 'Settings',
    icon: Settings,
    items: [
      {
        id: 'teacher-profile',
        label: 'My Profile',
        path: '/teacher/profile',
        icon: User,
        description: 'View personal profile details',
      },
      {
        id: 'teacher-settings',
        label: 'Settings',
        path: '/teacher/settings',
        icon: Settings,
        description: 'Account and notification preferences',
      },
    ],
  },
];

export const STUDENT_NAVIGATION: NavGroupConfig[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    items: [
      {
        id: 'student-dashboard',
        label: 'Dashboard',
        path: '/student/dashboard',
        icon: LayoutDashboard,
        description: 'Personal learning overview',
      },
    ],
  },
  {
    id: 'learning',
    label: 'Academics',
    icon: BookOpen,
    items: [
      {
        id: 'student-timetable',
        label: 'My Timetable',
        path: '/student/timetable',
        icon: CalendarDays,
        description: 'Today and weekly classes',
      },
      {
        id: 'student-materials',
        label: 'Study Materials',
        path: '/student/study-materials',
        icon: BookOpen,
        description: 'Notes and shared learning resources',
      },
      {
        id: 'student-homework',
        label: 'Homework',
        path: '/student/homework',
        icon: NotebookPen,
        description: 'Assigned homework and deadlines',
      },
      {
        id: 'student-submissions',
        label: 'My Submissions',
        path: '/student/submissions',
        icon: Upload,
        description: 'Track submitted assignments',
      },
      {
        id: 'student-examinations',
        label: 'Examinations',
        path: '/student/examinations',
        icon: ClipboardList,
        description: 'Upcoming and past examinations',
      },
      {
        id: 'student-results',
        label: 'Results',
        path: '/student/results',
        icon: FileCheck2,
        description: 'Published test and exam results',
      },
      {
        id: 'student-performance',
        label: 'My Performance',
        path: '/student/performance',
        icon: TrendingUp,
        description: 'Progress and subject-wise analysis',
      },
      {
        id: 'student-doubts',
        label: 'Ask Doubt',
        path: '/student/doubts',
        icon: HelpCircle,
        description: 'Submit questions and view replies',
      },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: UserCheck,
    items: buildAttendanceNavItems('/student/attendance', 'student'),
  },
  {
    id: 'information',
    label: 'Communication',
    icon: Megaphone,
    items: [
      {
        id: 'student-notices',
        label: 'Notices',
        path: '/student/notices',
        icon: Megaphone,
        description: 'Institute and batch announcements',
      },
      {
        id: 'student-fees',
        label: 'Fee Details',
        path: '/student/fees',
        icon: FileText,
        description: 'Fee plan, instalments, and receipts',
      },
    ],
  },
  {
    id: 'personal',
    label: 'Settings',
    icon: Settings,
    items: [
      {
        id: 'student-profile',
        label: 'My Profile',
        path: '/student/profile',
        icon: User,
        description: 'Personal and academic information',
      },
      {
        id: 'student-settings',
        label: 'Settings',
        path: '/student/settings',
        icon: Settings,
        description: 'Account and notification preferences',
      },
    ],
  },
];

export function getNavigationByRole(role: UserRole): NavGroupConfig[] {
  switch (role) {
    case 'ADMIN':
      return ADMIN_NAVIGATION;
    case 'TEACHER':
      return TEACHER_NAVIGATION;
    case 'STUDENT':
      return STUDENT_NAVIGATION;
  }
}

export function flattenNavigation(groups: NavGroupConfig[]): NavItemConfig[] {
  return groups.flatMap((group) => group.items);
}
