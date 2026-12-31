import { create } from 'zustand';
import type { UserRole } from '@/config/permissions';

export interface SessionUser {
  id: string;
  displayName: string;
  role: UserRole;
  email: string | null;
  isDevelopmentPreview: boolean;
}

interface AuthState {
  user: SessionUser | null;
  enterDevelopmentPreview: (role: UserRole) => void;
  clearSession: () => void;
}

const PREVIEW_USERS: Record<UserRole, SessionUser> = {
  ADMIN: {
    id: 'dev-preview-admin',
    displayName: 'Admin Preview',
    role: 'ADMIN',
    email: null,
    isDevelopmentPreview: true,
  },
  TEACHER: {
    id: 'dev-preview-teacher',
    displayName: 'Teacher Preview',
    role: 'TEACHER',
    email: null,
    isDevelopmentPreview: true,
  },
  STUDENT: {
    id: 'dev-preview-student',
    displayName: 'Student Preview',
    role: 'STUDENT',
    email: null,
    isDevelopmentPreview: true,
  },
};

const STORAGE_KEY = 'ims-dev-preview-role';

function readInitialPreviewUser(): SessionUser | null {
  if (!import.meta.env.DEV) return null;
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY) as UserRole | null;
    if (stored && stored in PREVIEW_USERS) {
      return PREVIEW_USERS[stored];
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

/**
 * Auth session store.
 * Development preview mode is strictly gated behind `import.meta.env.DEV`
 * and is never available in production builds.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  user: readInitialPreviewUser(),
  enterDevelopmentPreview: (role) => {
    if (!import.meta.env.DEV) {
      return;
    }
    try {
      window.sessionStorage.setItem(STORAGE_KEY, role);
    } catch {
      // Ignore storage errors
    }
    set({ user: PREVIEW_USERS[role] });
  },
  clearSession: () => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    set({ user: null });
  },
}));
