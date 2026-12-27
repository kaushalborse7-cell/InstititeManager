export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

export type PermissionKey =
  | 'dashboard.view'
  | 'admissions.manage'
  | 'students.manage'
  | 'staff.manage'
  | 'fees.manage'
  | 'fees.view_own'
  | 'batches.manage'
  | 'batches.view_assigned'
  | 'timetable.manage'
  | 'timetable.view_own'
  | 'attendance.manage'
  | 'attendance.mark'
  | 'attendance.view_own'
  | 'learning.manage'
  | 'learning.view_own'
  | 'examinations.manage'
  | 'examinations.view_own'
  | 'performance.view_all'
  | 'performance.view_assigned'
  | 'performance.view_own'
  | 'communication.manage'
  | 'communication.teacher'
  | 'notices.view'
  | 'reports.manage'
  | 'settings.institute'
  | 'settings.personal'
  | 'profile.view';

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  TEACHER: 'Teacher',
  STUDENT: 'Student',
};

export const ROLE_HOME_ROUTES: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  TEACHER: '/teacher/dashboard',
  STUDENT: '/student/dashboard',
};

export const ROLE_PERMISSIONS: Record<UserRole, readonly PermissionKey[]> = {
  ADMIN: [
    'dashboard.view',
    'admissions.manage',
    'students.manage',
    'staff.manage',
    'fees.manage',
    'batches.manage',
    'timetable.manage',
    'attendance.manage',
    'attendance.mark',
    'learning.manage',
    'examinations.manage',
    'performance.view_all',
    'communication.manage',
    'notices.view',
    'reports.manage',
    'settings.institute',
    'settings.personal',
    'profile.view',
  ],
  TEACHER: [
    'dashboard.view',
    'batches.view_assigned',
    'timetable.view_own',
    'attendance.mark',
    'learning.manage',
    'examinations.manage',
    'performance.view_assigned',
    'communication.teacher',
    'notices.view',
    'settings.personal',
    'profile.view',
  ],
  STUDENT: [
    'dashboard.view',
    'timetable.view_own',
    'attendance.view_own',
    'learning.view_own',
    'examinations.view_own',
    'performance.view_own',
    'notices.view',
    'fees.view_own',
    'settings.personal',
    'profile.view',
  ],
};

export function hasPermission(
  role: UserRole | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}
