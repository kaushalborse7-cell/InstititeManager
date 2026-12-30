import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { SideDrawer } from '@/components/modals/Overlays';
import { Button } from '@/components/ui/Button';
import styles from './FilterDrawer.module.css';

interface FilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  onApply: () => void;
  onReset: () => void;
  children: React.ReactNode;
}

export function FilterDrawer({
  open,
  onOpenChange,
  title = 'Advanced Filters',
  description = 'Narrow down results using backend-supported filter fields.',
  onApply,
  onReset,
  children,
}: FilterDrawerProps) {
  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={title}
      description={description}
      footer={
        <div className={styles.footer}>
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </Button>
          <div className={styles.footerRight}>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={onApply}>
              Apply Filters
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.body}>{children}</div>
    </SideDrawer>
  );
}
