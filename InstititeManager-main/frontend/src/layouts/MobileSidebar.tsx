import { Sheet, SheetContent, SheetTitle } from '@/components/ui/Sheet';
import type { UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';
import { SidebarContent } from './AppSidebar';

export function MobileSidebar({ role }: { role: UserRole }) {
  const open = useAppStore((s) => s.mobileSidebarOpen);
  const setOpen = useAppStore((s) => s.setMobileSidebarOpen);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="w-[264px] p-0" hideClose>
        <SheetTitle className="sr-only">Navigation menu</SheetTitle>
        <SidebarContent
          role={role}
          collapsed={false}
          onNavigate={() => setOpen(false)}
          showCollapseToggle={false}
        />
      </SheetContent>
    </Sheet>
  );
}

export { MobileSidebar as MobileNavigation };
