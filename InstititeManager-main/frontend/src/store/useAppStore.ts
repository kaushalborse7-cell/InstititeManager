import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRANDING_CONFIG } from '@/config/branding';

interface AppUiState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  commandPaletteOpen: boolean;
  selectedAcademicYear: string;
  expandedNavGroup: string | null;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSelectedAcademicYear: (year: string) => void;
  setExpandedNavGroup: (groupId: string | null) => void;
}

export const useAppStore = create<AppUiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      commandPaletteOpen: false,
      selectedAcademicYear: BRANDING_CONFIG.defaultAcademicYear,
      expandedNavGroup: null,
      toggleSidebarCollapsed: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setSelectedAcademicYear: (year) => set({ selectedAcademicYear: year }),
      setExpandedNavGroup: (groupId) => set({ expandedNavGroup: groupId }),
    }),
    {
      name: 'ims-ui-preferences',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        selectedAcademicYear: state.selectedAcademicYear,
        expandedNavGroup: state.expandedNavGroup,
      }),
    },
  ),
);
