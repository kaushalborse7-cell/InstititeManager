import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BRANDING_CONFIG } from '@/config/branding';

interface AppUiState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  commandPaletteOpen: boolean;
  selectedAcademicYear: string;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSelectedAcademicYear: (year: string) => void;
}

export const useAppStore = create<AppUiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      commandPaletteOpen: false,
      selectedAcademicYear: BRANDING_CONFIG.defaultAcademicYear,
      toggleSidebarCollapsed: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setSelectedAcademicYear: (year) => set({ selectedAcademicYear: year }),
    }),
    {
      name: 'ims-ui-preferences',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        selectedAcademicYear: state.selectedAcademicYear,
      }),
    },
  ),
);
