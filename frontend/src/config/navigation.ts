import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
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
  items: NavItemConfig[];
}

export const ADMIN_NAVIGATION: NavGroupConfig[] = [
  {
    id: 'overview',
    label: 'OVERVIEW',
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
    label: 'PEOPLE',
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
    label: 'FINANCE',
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
    label: 'ACADEMICS',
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
    label: 'ATTENDANCE',
    items: [
      {
        id: 'admin-attendance',
        label: 'Attendance',
        path: '/admin/attendance',
        icon: UserCheck,
        permission: 'attendance.manage',
        description: 'Daily and lecture-wise attendance tracking',
        keywords: ['present', 'absent', 'late'],
      },
    ],
  },
  {
    id: 'communication',
    label: 'COMMUNICATION',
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
    label: 'ANALYTICS',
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
    label: 'SYSTEM',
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
    label: 'OVERVIEW',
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
    label: 'ACADEMICS',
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
        id: 'teacher-attendance',
        label: 'Attendance',
        path: '/teacher/attendance',
        icon: UserCheck,
        description: 'Mark and review batch attendance',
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
    id: 'communication',
    label: 'COMMUNICATION',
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
    label: 'PERSONAL',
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
    label: 'OVERVIEW',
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
    label: 'LEARNING',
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
        id: 'student-attendance',
        label: 'My Attendance',
        path: '/student/attendance',
        icon: UserCheck,
        description: 'Personal attendance summary and history',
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
    id: 'information',
    label: 'INFORMATION',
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
    label: 'PERSONAL',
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
