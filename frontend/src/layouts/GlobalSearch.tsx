import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/Command';
import { flattenNavigation, getNavigationByRole } from '@/config/navigation';
import type { UserRole } from '@/config/permissions';
import { useAppStore } from '@/store/useAppStore';

export function GlobalSearch({ role }: { role: UserRole }) {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const navigate = useNavigate();

  const items = React.useMemo(
    () => flattenNavigation(getNavigationByRole(role)),
    [role],
  );

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(!useAppStore.getState().commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setOpen]);

  const handleSelect = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open global search"
        className="inline-flex h-9 items-center gap-2 rounded-control border border-border bg-white/75 px-3 text-[13px] text-text-muted transition-all duration-150 hover:border-primary/30 hover:bg-white sm:w-[200px] lg:w-[232px]"
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
        <span className="hidden flex-1 text-left sm:inline">Search...</span>
        <kbd className="hidden rounded-[5px] border border-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-text-muted sm:inline-block">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search pages and quick navigation..." />
        <CommandList>
          <CommandEmpty>No matching pages found.</CommandEmpty>
          <CommandGroup heading="Authorized Pages">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.id}
                  value={`${item.label} ${item.description ?? ''} ${(item.keywords ?? []).join(' ')}`}
                  onSelect={() => handleSelect(item.path)}
                >
                  <Icon className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.label}</p>
                    {item.description && (
                      <p className="truncate text-xs text-text-muted">{item.description}</p>
                    )}
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
